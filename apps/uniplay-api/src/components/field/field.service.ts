import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, ObjectId } from 'mongoose';
import {
	lookupAuthMemberLiked,
	lookupMember,
	removeEmptyFields,
	shapeIntoMongoObjectId,
	shapeIntoSearchRegex,
	unwindMember,
	visibleFieldStatuses,
} from '../../libs/config';
import { SportField, SportFields } from '../../libs/dto/field/field';
import {
	AllFieldsInquiry,
	FieldInput,
	FieldsInquiry,
	OrdinaryInquiry,
	OwnerFieldsInquiry,
	SortedFieldsInquiry,
} from '../../libs/dto/field/field.input';
import { FieldUpdate, FieldUpdateByAdmin } from '../../libs/dto/field/field.update';
import { Member } from '../../libs/dto/member/member';
import { Direction, Message } from '../../libs/enums/common.enum';
import { FieldStatus } from '../../libs/enums/field.enum';
import { LikeGroup } from '../../libs/enums/like.enum';
import { MemberType } from '../../libs/enums/member.enum';
import { NotificationGroup, NotificationType } from '../../libs/enums/notification.enum';
import { ViewGroup } from '../../libs/enums/view.enum';
import { StatisticModifier, T } from '../../libs/types/common';
import { BookingService } from '../booking/booking.service';
import { LikeService } from '../like/like.service';
import { MemberService } from '../member/member.service';
import { NotificationService } from '../notification/notification.service';
import { ViewService } from '../view/view.service';

@Injectable()
export class FieldService {
	constructor(
		@InjectModel('Field') private readonly fieldModel: Model<SportField>,
		private readonly memberService: MemberService,
		private readonly bookingService: BookingService,
		private readonly likeService: LikeService,
		private readonly viewService: ViewService,
		private readonly notificationService: NotificationService,
	) {}

	public async getField(authMember: Member | null, fieldId: ObjectId): Promise<SportField> {
		const match: T = { _id: fieldId, fieldStatus: { $ne: FieldStatus.DELETE } };
		const result: SportField[] = await this.fieldModel
			.aggregate([{ $match: match }, lookupMember, unwindMember])
			.exec();
		const targetField = result[0];
		if (!targetField) throw new NotFoundException(Message.NO_DATA_FOUND);

		// A field waiting for approval is shown only to its owner and to admins
		const isMine = String(authMember?._id) === String(targetField.memberId);
		const isVisible = visibleFieldStatuses.includes(targetField.fieldStatus);
		if (!isVisible && !isMine && authMember?.memberType !== MemberType.ADMIN) {
			throw new NotFoundException(Message.NO_DATA_FOUND);
		}

		if (authMember) {
			const memberId = authMember._id;
			if (!isMine && isVisible) {
				const newView = await this.viewService.recordView({
					memberId,
					viewRefId: fieldId,
					viewGroup: ViewGroup.FIELD,
				});
				if (newView) {
					await this.fieldStatsEditor({ _id: fieldId, targetKey: 'fieldViews', modifier: 1 });
					targetField.fieldViews++;
				}
			}
			targetField.meLiked = await this.likeService.checkLikeExistence({
				memberId,
				likeRefId: fieldId,
				likeGroup: LikeGroup.FIELD,
			});
		}
		return targetField;
	}

	public async getFields(memberId: ObjectId | null, input: FieldsInquiry): Promise<SportFields> {
		const { memberId: ownerId, locationList, typeList, options, pricesRange, text } = input.search;
		const match: T = { fieldStatus: FieldStatus.ACTIVE };

		if (ownerId) match.memberId = shapeIntoMongoObjectId(ownerId);
		if (locationList?.length) match.fieldLocation = { $in: locationList };
		if (typeList?.length) match.fieldType = { $in: typeList };
		if (pricesRange) match.fieldPrice = { $gte: pricesRange.start, $lte: pricesRange.end };
		if (text) match.$or = this.shapeTextSearch(text);
		options?.forEach((ele) => (match[ele] = true));

		return await this.findFields(match, input, [lookupAuthMemberLiked(memberId)]);
	}

	public async likeTargetField(memberId: ObjectId, likeRefId: ObjectId): Promise<SportField> {
		const target = await this.fieldModel.exists({ _id: likeRefId, fieldStatus: { $in: visibleFieldStatuses } }).exec();
		if (!target) throw new NotFoundException(Message.NO_DATA_FOUND);

		const likeInput = { memberId, likeRefId, likeGroup: LikeGroup.FIELD };
		const modifier = await this.likeService.toggleLike(likeInput);
		const result = await this.fieldStatsEditor({ _id: likeRefId, targetKey: 'fieldLikes', modifier });
		if (modifier === 1) {
			await this.notificationService.notify({
				notificationType: NotificationType.LIKE,
				notificationGroup: NotificationGroup.FIELD,
				notificationTitle: 'New like',
				notificationDesc: `Someone liked ${result.fieldTitle}`,
				authorId: memberId,
				receiverId: result.memberId,
				fieldId: likeRefId,
			});
		}
		result.meLiked = await this.likeService.checkLikeExistence(likeInput);
		return result;
	}

	public async getFavorites(memberId: ObjectId, input: OrdinaryInquiry): Promise<SportFields> {
		return await this.likeService.getFavoriteFields(memberId, input);
	}

	public async getVisited(memberId: ObjectId, input: OrdinaryInquiry): Promise<SportFields> {
		return await this.viewService.getVisitedFields(memberId, input);
	}

	/** OWNER **/

	public async createField(memberId: ObjectId, input: FieldInput): Promise<SportField> {
		this.checkWorkingHours(input.fieldOpenHour, input.fieldCloseHour);

		let result: SportField;
		try {
			result = await this.fieldModel.create({ ...removeEmptyFields(input), memberId });
		} catch (err) {
			console.log('Error, createField:', err);
			throw new BadRequestException(Message.CREATE_FAILED);
		}
		await this.memberService.memberStatsEditor({ _id: memberId, targetKey: 'memberFields', modifier: 1 });
		return result;
	}

	public async updateField(memberId: ObjectId, input: FieldUpdate): Promise<SportField> {
		const { _id, ...data }: T = removeEmptyFields(input);
		const search: T = {
			_id: shapeIntoMongoObjectId(_id),
			memberId,
			fieldStatus: { $ne: FieldStatus.DELETE },
		};

		const target = await this.fieldModel.findOne(search).lean<SportField>().exec();
		if (!target) throw new NotFoundException(Message.NO_DATA_FOUND);
		this.checkWorkingHours(data.fieldOpenHour ?? target.fieldOpenHour, data.fieldCloseHour ?? target.fieldCloseHour);

		// An owner opens and closes only an approved field
		if (data.fieldStatus === FieldStatus.ACTIVE || data.fieldStatus === FieldStatus.CLOSED) {
			if (target.fieldStatus === FieldStatus.PENDING) throw new BadRequestException(Message.FIELD_NOT_APPROVED);
			search.fieldStatus = { $in: visibleFieldStatuses };
		}
		await this.checkAffectedBookings(target._id, data);

		return await this.updateAndReturn(search, data);
	}

	public async getOwnerFields(memberId: ObjectId, input: OwnerFieldsInquiry): Promise<SportFields> {
		const match: T = { memberId, fieldStatus: input.search.fieldStatus ?? { $ne: FieldStatus.DELETE } };
		return await this.findFields(match, input);
	}

	/** ADMIN **/

	public async getAllFieldsByAdmin(input: AllFieldsInquiry): Promise<SportFields> {
		const { fieldStatus, locationList, typeList, text } = input.search;
		const match: T = {};
		if (fieldStatus) match.fieldStatus = fieldStatus;
		if (locationList?.length) match.fieldLocation = { $in: locationList };
		if (typeList?.length) match.fieldType = { $in: typeList };
		if (text) match.$or = this.shapeTextSearch(text);

		return await this.findFields(match, input);
	}

	public async updateFieldByAdmin(adminId: ObjectId, input: FieldUpdateByAdmin): Promise<SportField> {
		const { _id, fieldStatus } = input;
		const search: T = { _id: shapeIntoMongoObjectId(_id), fieldStatus: { $ne: FieldStatus.DELETE } };

		if (fieldStatus === FieldStatus.ACTIVE) {
			const target = await this.fieldModel.findOne(search).lean<SportField>().exec();
			if (!target) throw new NotFoundException(Message.NO_DATA_FOUND);

			const isOwnerActive = await this.memberService.checkActiveOwner(target.memberId);
			if (!isOwnerActive) throw new BadRequestException(Message.OWNER_NOT_ACTIVE);
		}

		const result = await this.updateAndReturn(search, { fieldStatus });
		if (fieldStatus !== FieldStatus.ACTIVE) {
			await this.bookingService.cancelUpcomingBookings({ fieldId: result._id }, adminId);
		}
		await this.notificationService.notify({
			notificationType: NotificationType.FIELD_STATUS,
			notificationGroup: NotificationGroup.FIELD,
			notificationTitle: 'Field status changed',
			notificationDesc: `The administrator changed ${result.fieldTitle} to ${fieldStatus}`,
			receiverId: result.memberId,
			fieldId: result._id,
		});
		return result;
	}

	/** SHARED **/

	public async findVisibleField(fieldId: ObjectId): Promise<SportField> {
		const result = await this.fieldModel
			.findOne({ _id: fieldId, fieldStatus: { $in: visibleFieldStatuses } })
			.lean<SportField>()
			.exec();
		if (!result) throw new NotFoundException(Message.NO_DATA_FOUND);
		return result;
	}

	public async setFieldRating(fieldId: ObjectId, fieldRating: number, fieldReviews: number): Promise<void> {
		await this.fieldModel.updateOne({ _id: fieldId }, { fieldRating, fieldReviews }).exec();
	}

	public async fieldStatsEditor(input: StatisticModifier): Promise<SportField> {
		const { _id, targetKey, modifier } = input;
		const result = await this.fieldModel
			.findOneAndUpdate({ _id }, { $inc: { [targetKey]: modifier } }, { returnDocument: 'after' })
			.lean<SportField>()
			.exec();
		if (!result) throw new NotFoundException(Message.UPDATE_FAILED);
		return result;
	}

	private async updateAndReturn(search: T, data: T): Promise<SportField> {
		const isDeleting = data.fieldStatus === FieldStatus.DELETE;
		if (isDeleting) data.deletedAt = new Date();

		const result = await this.fieldModel
			.findOneAndUpdate(search, { $set: data }, { returnDocument: 'after', runValidators: true })
			.lean<SportField>()
			.exec();
		if (!result) throw new NotFoundException(Message.NO_DATA_FOUND);

		if (isDeleting) {
			await this.memberService.memberStatsEditor({
				_id: result.memberId,
				targetKey: 'memberFields',
				modifier: -1,
			});
		}
		return result;
	}

	/** Players must not lose a confirmed booking because the owner closes the field at that time **/
	private async checkAffectedBookings(fieldId: ObjectId, data: T): Promise<void> {
		const { fieldStatus, fieldClosedDates, fieldOpenHour, fieldCloseHour } = data;
		const isClosing = fieldStatus === FieldStatus.CLOSED || fieldStatus === FieldStatus.DELETE;

		const affected: T[] = [];
		if (isClosing) affected.push({});
		if (fieldClosedDates?.length) affected.push({ bookingDate: { $in: fieldClosedDates } });
		if (fieldOpenHour !== undefined) affected.push({ bookingHour: { $lt: fieldOpenHour } });
		if (fieldCloseHour !== undefined) affected.push({ bookingHour: { $gte: fieldCloseHour } });
		if (!affected.length) return;

		const hasBookings = await this.bookingService.hasUpcomingBookings({ fieldId, $or: affected });
		if (hasBookings) throw new BadRequestException(Message.FIELD_HAS_BOOKINGS);
	}

	private checkWorkingHours(openHour: number, closeHour: number): void {
		if (openHour >= closeHour) throw new BadRequestException(Message.INVALID_WORKING_HOURS);
	}

	private shapeTextSearch(text: string): T[] {
		const regex = shapeIntoSearchRegex(text);
		return [{ fieldTitle: regex }, { fieldAddress: regex }];
	}

	private async findFields(match: T, input: SortedFieldsInquiry, lookups: any[] = []): Promise<SportFields> {
		const { page, limit, sort, direction } = input;
		const sorting: T = { [sort ?? 'createdAt']: direction ?? Direction.DESC, _id: Direction.DESC };

		const result = await this.fieldModel
			.aggregate([
				{ $match: match },
				{ $sort: sorting },
				{
					$facet: {
						list: [{ $skip: (page - 1) * limit }, { $limit: limit }, ...lookups, lookupMember, unwindMember],
						metaCounter: [{ $count: 'total' }],
					},
				},
			])
			.exec();
		return result[0];
	}
}

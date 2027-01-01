import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, ObjectId } from 'mongoose';
import {
	isDuplicateError,
	lookupAuthMemberLiked,
	removeEmptyFields,
	shapeIntoMongoObjectId,
	shapeIntoSearchRegex,
} from '../../libs/config';
import { SportField } from '../../libs/dto/field/field';
import { Member, Members } from '../../libs/dto/member/member';
import { LoginInput, MemberInput, MembersInquiry, OwnersInquiry } from '../../libs/dto/member/member.input';
import { MemberUpdate, MemberUpdateByAdmin } from '../../libs/dto/member/member.update';
import { Direction, Message } from '../../libs/enums/common.enum';
import { FieldStatus } from '../../libs/enums/field.enum';
import { LikeGroup } from '../../libs/enums/like.enum';
import { MemberStatus, MemberType } from '../../libs/enums/member.enum';
import { NotificationGroup, NotificationType } from '../../libs/enums/notification.enum';
import { ViewGroup } from '../../libs/enums/view.enum';
import { StatisticModifier, T } from '../../libs/types/common';
import { AuthService } from '../auth/auth.service';
import { BookingService } from '../booking/booking.service';
import { LikeService } from '../like/like.service';
import { MatchService } from '../match/match.service';
import { NotificationService } from '../notification/notification.service';
import { ViewService } from '../view/view.service';

@Injectable()
export class MemberService {
	constructor(
		@InjectModel('Member') private readonly memberModel: Model<Member>,
		@InjectModel('Field') private readonly fieldModel: Model<SportField>,
		private readonly authService: AuthService,
		private readonly bookingService: BookingService,
		private readonly likeService: LikeService,
		private readonly viewService: ViewService,
		private readonly matchService: MatchService,
		private readonly notificationService: NotificationService,
	) {}

	public async signup(input: MemberInput): Promise<Member> {
		const data = removeEmptyFields(input);
		data.memberPassword = await this.authService.hashPassword(input.memberPassword);

		try {
			const result = await this.memberModel.create(data);
			result.accessToken = await this.authService.createToken(result);
			return result;
		} catch (err) {
			if (isDuplicateError(err)) throw new BadRequestException(Message.USED_NICK_OR_PHONE);
			console.log('Error, signup:', err);
			throw new BadRequestException(Message.CREATE_FAILED);
		}
	}

	public async login(input: LoginInput): Promise<Member> {
		const { memberNick, memberPassword } = input;
		const response = await this.memberModel
			.findOne({ memberNick, memberStatus: { $ne: MemberStatus.DELETE } })
			.select('+memberPassword')
			.exec();
		if (!response) throw new NotFoundException(Message.NO_MEMBER_NICK);

		const isMatch = await this.authService.comparePasswords(memberPassword, response.memberPassword as string);
		if (!isMatch) throw new BadRequestException(Message.WRONG_PASSWORD);
		if (response.memberStatus === MemberStatus.BLOCK) throw new ForbiddenException(Message.BLOCKED_USER);

		response.accessToken = await this.authService.createToken(response);
		return response;
	}

	public async updateMember(memberId: ObjectId, input: MemberUpdate): Promise<Member> {
		const { currentPassword, ...data }: T = removeEmptyFields(input);

		if (data.memberPassword) {
			await this.checkCurrentPassword(memberId, currentPassword);
			data.memberPassword = await this.authService.hashPassword(data.memberPassword);
		}

		const result = await this.updateAndReturn({ _id: memberId, memberStatus: MemberStatus.ACTIVE }, data);
		result.accessToken = await this.authService.createToken(result);
		return result;
	}

	public async getMember(authMember: Member | null, targetId: ObjectId): Promise<Member> {
		const search: T = { _id: targetId, memberStatus: MemberStatus.ACTIVE };
		const targetMember = await this.memberModel.findOne(search).lean<Member>().exec();
		if (!targetMember) throw new NotFoundException(Message.NO_DATA_FOUND);

		const isMe = String(authMember?._id) === String(targetId);

		if (authMember) {
			const memberId = authMember._id;
			if (!isMe) {
				const newView = await this.viewService.recordView({
					memberId,
					viewRefId: targetId,
					viewGroup: ViewGroup.MEMBER,
				});
				if (newView) {
					await this.memberStatsEditor({ _id: targetId, targetKey: 'memberViews', modifier: 1 });
					targetMember.memberViews++;
				}
			}
			targetMember.meLiked = await this.likeService.checkLikeExistence({
				memberId,
				likeRefId: targetId,
				likeGroup: LikeGroup.MEMBER,
			});
		}

		// Owners are contacted by players, but the phone of an ordinary user stays private
		const canSeePhone =
			isMe || targetMember.memberType === MemberType.OWNER || authMember?.memberType === MemberType.ADMIN;
		if (!canSeePhone) delete targetMember.memberPhone;

		return targetMember;
	}

	public async getOwners(memberId: ObjectId | null, input: OwnersInquiry): Promise<Members> {
		const { text } = input.search;
		const match: T = { memberType: MemberType.OWNER, memberStatus: MemberStatus.ACTIVE };
		if (text) match.memberNick = shapeIntoSearchRegex(text);

		return await this.findMembers(match, input, [lookupAuthMemberLiked(memberId)]);
	}

	public async likeTargetMember(memberId: ObjectId, likeRefId: ObjectId): Promise<Member> {
		const search: T = { _id: likeRefId, memberStatus: MemberStatus.ACTIVE };
		const target = await this.memberModel.exists(search).exec();
		if (!target) throw new NotFoundException(Message.NO_DATA_FOUND);

		const likeInput = { memberId, likeRefId, likeGroup: LikeGroup.MEMBER };
		const modifier = await this.likeService.toggleLike(likeInput);
		const result = await this.memberStatsEditor({ _id: likeRefId, targetKey: 'memberLikes', modifier });
		if (modifier === 1) {
			await this.notificationService.notify({
				notificationType: NotificationType.LIKE,
				notificationGroup: NotificationGroup.MEMBER,
				notificationTitle: 'New like',
				notificationDesc: 'Someone liked your profile',
				authorId: memberId,
				receiverId: likeRefId,
			});
		}

		const isMe = String(memberId) === String(likeRefId);
		if (!isMe && result.memberType !== MemberType.OWNER) delete result.memberPhone;
		result.meLiked = await this.likeService.checkLikeExistence(likeInput);
		return result;
	}

	/** ADMIN **/

	public async getAllMembersByAdmin(input: MembersInquiry): Promise<Members> {
		const { memberStatus, memberType, text } = input.search;
		const match: T = {};
		if (memberStatus) match.memberStatus = memberStatus;
		if (memberType) match.memberType = memberType;
		if (text) match.memberNick = shapeIntoSearchRegex(text);

		return await this.findMembers(match, input);
	}

	public async updateMemberByAdmin(adminId: ObjectId, input: MemberUpdateByAdmin): Promise<Member> {
		const { _id, ...data }: T = removeEmptyFields(input);
		const targetId = shapeIntoMongoObjectId(_id);

		// An admin must not lose access by changing the own account
		if (String(adminId) === String(targetId)) throw new ForbiddenException(Message.NOT_ALLOWED_REQUEST);

		if (data.memberStatus) data.deletedAt = data.memberStatus === MemberStatus.DELETE ? new Date() : null;
		const result = await this.updateAndReturn({ _id: targetId }, data);

		// Nobody can book a field whose owner is blocked, deleted or no longer an owner
		if (result.memberStatus !== MemberStatus.ACTIVE || result.memberType !== MemberType.OWNER) {
			await this.fieldModel
				.updateMany({ memberId: targetId, fieldStatus: FieldStatus.ACTIVE }, { fieldStatus: FieldStatus.CLOSED })
				.exec();
			await this.bookingService.cancelUpcomingBookings({ ownerId: targetId }, adminId);
		}
		// A blocked player must not keep the slots busy
		if (result.memberStatus !== MemberStatus.ACTIVE) {
			await this.bookingService.cancelUpcomingBookings({ memberId: targetId }, adminId);
			await this.matchService.removePlayer(targetId);
		}
		return result;
	}

	/** SHARED **/

	public async memberStatsEditor(input: StatisticModifier): Promise<Member> {
		const { _id, targetKey, modifier } = input;
		const result = await this.memberModel
			.findOneAndUpdate({ _id }, { $inc: { [targetKey]: modifier } }, { returnDocument: 'after' })
			.lean<Member>()
			.exec();
		if (!result) throw new NotFoundException(Message.UPDATE_FAILED);
		return result;
	}

	public async checkActiveOwner(memberId: ObjectId): Promise<boolean> {
		const search: T = { _id: memberId, memberType: MemberType.OWNER, memberStatus: MemberStatus.ACTIVE };
		return !!(await this.memberModel.exists(search).exec());
	}

	private async updateAndReturn(search: T, data: T): Promise<Member> {
		let result: Member | null;
		try {
			result = await this.memberModel
				.findOneAndUpdate(search, { $set: data }, { returnDocument: 'after', runValidators: true })
				.lean<Member>()
				.exec();
		} catch (err) {
			if (isDuplicateError(err)) throw new BadRequestException(Message.USED_NICK_OR_PHONE);
			console.log('Error, updateAndReturn:', err);
			throw new BadRequestException(Message.UPDATE_FAILED);
		}
		if (!result) throw new NotFoundException(Message.NO_DATA_FOUND);
		return result;
	}

	private async checkCurrentPassword(memberId: ObjectId, currentPassword?: string): Promise<void> {
		const member = await this.memberModel.findOne({ _id: memberId }).select('+memberPassword').exec();
		const isMatch =
			!!currentPassword &&
			!!member?.memberPassword &&
			(await this.authService.comparePasswords(currentPassword, member.memberPassword));
		if (!isMatch) throw new BadRequestException(Message.WRONG_PASSWORD);
	}

	private async findMembers(match: T, input: OwnersInquiry | MembersInquiry, lookups: any[] = []): Promise<Members> {
		const { page, limit, sort, direction } = input;
		// _id makes the order stable, so pages never repeat the same member
		const sorting: T = { [sort ?? 'createdAt']: direction ?? Direction.DESC, _id: Direction.DESC };

		const result = await this.memberModel
			.aggregate([
				{ $match: match },
				{ $sort: sorting },
				{
					$facet: {
						list: [{ $skip: (page - 1) * limit }, { $limit: limit }, { $unset: 'memberPassword' }, ...lookups],
						metaCounter: [{ $count: 'total' }],
					},
				},
			])
			.exec();
		return result[0];
	}
}

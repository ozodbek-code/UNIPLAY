import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, ObjectId } from 'mongoose';
import {
	bookingCancelHours,
	bookingMaxDays,
	bookingMaxUpcoming,
	isDuplicateError,
	lookupAuthMemberLiked,
	lookupBookingField,
	lookupBookingOwner,
	lookupMember,
	shapeIntoMongoObjectId,
	unwindMember,
	visibleFieldStatuses,
} from '../../libs/config';
import { Booking, Bookings, BookingSlot, CitySchedule, CitySlot, FieldSchedule } from '../../libs/dto/booking/booking';
import {
	AllBookingsInquiry,
	BookingInput,
	BookingsInquiry,
	CityScheduleInquiry,
	ScheduleInquiry,
} from '../../libs/dto/booking/booking.input';
import { SportField } from '../../libs/dto/field/field';
import { Member } from '../../libs/dto/member/member';
import { BookingStatus } from '../../libs/enums/booking.enum';
import { Direction, Message } from '../../libs/enums/common.enum';
import { FieldStatus } from '../../libs/enums/field.enum';
import { MemberType } from '../../libs/enums/member.enum';
import { NotificationGroup, NotificationType } from '../../libs/enums/notification.enum';
import { addHours, getKoreanDate, shapeKoreanTime } from '../../libs/time';
import { T } from '../../libs/types/common';
import { MatchService } from '../match/match.service';
import { NotificationService } from '../notification/notification.service';

@Injectable()
export class BookingService {
	constructor(
		@InjectModel('Booking') private readonly bookingModel: Model<Booking>,
		@InjectModel('Field') private readonly fieldModel: Model<SportField>,
		@InjectModel('Member') private readonly memberModel: Model<Member>,
		private readonly matchService: MatchService,
		private readonly notificationService: NotificationService,
	) {}

	public async getFieldSchedule(input: ScheduleInquiry): Promise<FieldSchedule> {
		const { bookingDate } = input;
		const field = await this.findVisibleField(input.fieldId);

		const bookings = await this.bookingModel
			.find({
				fieldId: field._id,
				bookingStatus: BookingStatus.CONFIRMED,
				bookingStartAt: { $gte: shapeKoreanTime(bookingDate, 0), $lt: shapeKoreanTime(bookingDate, 24) },
			})
			.lean<Booking[]>()
			.exec();
		const bookedHours = new Set(bookings.map((ele) => ele.bookingHour));

		const slots: BookingSlot[] = [];
		for (let hour = field.fieldOpenHour; hour < field.fieldCloseHour; hour++) {
			const isAvailable = !bookedHours.has(hour) && !this.findSlotProblem(field, bookingDate, hour);
			slots.push({ hour, isAvailable });
		}
		return { fieldId: field._id, bookingDate, fieldPrice: field.fieldPrice, slots };
	}

	public async getCitySchedule(memberId: ObjectId | null, input: CityScheduleInquiry): Promise<CitySchedule> {
		const { page, limit, fieldLocation, bookingDate, typeList } = input;
		const match: T = { fieldStatus: FieldStatus.ACTIVE, fieldLocation };
		if (typeList?.length) match.fieldType = { $in: typeList };

		const [{ list, metaCounter }] = await this.fieldModel
			.aggregate([
				{ $match: match },
				{ $sort: { fieldRank: -1, _id: -1 } },
				{
					$facet: {
						list: [{ $skip: (page - 1) * limit }, { $limit: limit }, lookupAuthMemberLiked(memberId)],
						metaCounter: [{ $count: 'total' }],
					},
				},
			])
			.exec();

		// Two requests for all fields together, not one for each field
		const fieldIds: ObjectId[] = list.map((ele: SportField) => ele._id);
		const [bookings, matches] = await Promise.all([
			this.bookingModel
				.find({ fieldId: { $in: fieldIds }, bookingDate, bookingStatus: BookingStatus.CONFIRMED })
				.lean<Booking[]>()
				.exec(),
			this.matchService.findOpenMatches(fieldIds, bookingDate),
		]);
		const shapeKey = (fieldId: ObjectId, hour: number): string => `${fieldId}-${hour}`;
		const bookingMap = new Map(bookings.map((ele) => [shapeKey(ele.fieldId, ele.bookingHour), ele]));
		const matchMap = new Map(matches.map((ele) => [shapeKey(ele.fieldId, ele.matchHour), ele]));

		return {
			bookingDate,
			metaCounter,
			list: list.map((field: SportField) => {
				const slots: CitySlot[] = [];
				for (let hour = field.fieldOpenHour; hour < field.fieldCloseHour; hour++) {
					const booking = bookingMap.get(shapeKey(field._id, hour));
					const openMatch = matchMap.get(shapeKey(field._id, hour));
					slots.push({
						hour,
						isAvailable: !booking && !this.findSlotProblem(field, bookingDate, hour),
						bookingId: booking && String(booking.memberId) === String(memberId) ? booking._id : undefined,
						matchId: openMatch?._id,
						matchPlacesLeft: openMatch?.matchPlacesLeft,
					});
				}
				return { fieldData: field, slots };
			}),
		};
	}

	public async createBooking(memberId: ObjectId, input: BookingInput): Promise<Booking> {
		const { bookingDate, bookingHour } = input;
		const field = await this.findVisibleField(input.fieldId);

		const problem = this.findSlotProblem(field, bookingDate, bookingHour);
		if (problem) throw new BadRequestException(problem);

		// Owners fill their own field without limits, for example for clients who call by phone
		const isLimited = String(field.memberId) !== String(memberId);
		if (isLimited && (await this.countUpcomingBookings(memberId)) >= bookingMaxUpcoming) {
			throw new BadRequestException(Message.TOO_MANY_BOOKINGS);
		}

		let result: Booking;
		try {
			result = await this.bookingModel.create({
				bookingDate,
				bookingHour,
				bookingStartAt: shapeKoreanTime(bookingDate, bookingHour),
				bookingEndAt: shapeKoreanTime(bookingDate, bookingHour + 1),
				bookingPrice: field.fieldPrice,
				fieldId: field._id,
				memberId,
				ownerId: field.memberId,
			});
		} catch (err) {
			// The unique index of the schema lets only one booking win
			if (isDuplicateError(err)) throw new BadRequestException(Message.SLOT_ALREADY_BOOKED);
			console.log('Error, createBooking:', err);
			throw new BadRequestException(Message.CREATE_FAILED);
		}

		// Checked again: several requests sent at the same moment could all pass the first check
		if (isLimited && (await this.countUpcomingBookings(memberId)) > bookingMaxUpcoming) {
			await this.bookingModel.deleteOne({ _id: result._id }).exec();
			throw new BadRequestException(Message.TOO_MANY_BOOKINGS);
		}

		await this.editBookingStats(result, 1);
		await this.notifyBooking(result, NotificationType.BOOKING_CREATED, result.ownerId, memberId);
		return result;
	}

	public async cancelBooking(authMember: Member, bookingId: ObjectId): Promise<Booking> {
		const booking = await this.bookingModel.findOne({ _id: bookingId }).lean<Booking>().exec();

		const isPlayer = String(booking?.memberId) === String(authMember._id);
		const isManager = String(booking?.ownerId) === String(authMember._id) || authMember.memberType === MemberType.ADMIN;
		if (!booking || (!isPlayer && !isManager)) throw new NotFoundException(Message.NO_DATA_FOUND);
		if (booking.bookingStatus !== BookingStatus.CONFIRMED) throw new BadRequestException(Message.BOOKING_NOT_ACTIVE);

		// Owners and admins can cancel until the start, players only some hours before it
		const deadline = addHours(booking.bookingStartAt, isManager ? 0 : -bookingCancelHours);
		if (new Date() >= deadline) throw new BadRequestException(Message.CANCEL_TOO_LATE);

		const result = await this.cancelAndReturn(booking, authMember._id);
		if (!result) throw new BadRequestException(Message.BOOKING_NOT_ACTIVE);
		return result;
	}

	public async getMyBookings(memberId: ObjectId, input: BookingsInquiry): Promise<Bookings> {
		const { bookingStatus } = input.search;
		const match: T = { memberId };
		if (bookingStatus) match.bookingStatus = bookingStatus;

		return await this.findBookings(match, input);
	}

	/** OWNER **/

	public async getOwnerBookings(ownerId: ObjectId, input: AllBookingsInquiry): Promise<Bookings> {
		return await this.findBookings({ ownerId, ...this.shapeMatchQuery(input) }, input);
	}

	/** ADMIN **/

	public async getAllBookingsByAdmin(input: AllBookingsInquiry): Promise<Bookings> {
		return await this.findBookings(this.shapeMatchQuery(input), input);
	}

	/** SHARED: used by FieldService and MemberService **/

	public async hasPlayed(memberId: ObjectId, fieldId: ObjectId): Promise<boolean> {
		const search: T = {
			memberId,
			fieldId,
			bookingStatus: { $ne: BookingStatus.CANCELLED },
			bookingEndAt: { $lte: new Date() },
		};
		return !!(await this.bookingModel.exists(search).exec());
	}

	public async hasUpcomingBookings(search: T): Promise<boolean> {
		return !!(await this.bookingModel.exists({ ...search, ...this.shapeUpcomingQuery() }).exec());
	}

	public async cancelUpcomingBookings(search: T, cancelledBy: ObjectId): Promise<void> {
		const bookings = await this.bookingModel
			.find({ ...search, ...this.shapeUpcomingQuery() })
			.lean<Booking[]>()
			.exec();
		for (const booking of bookings) await this.cancelAndReturn(booking, cancelledBy);
	}

	private async countUpcomingBookings(memberId: ObjectId): Promise<number> {
		const search: T = { memberId, ownerId: { $ne: memberId }, ...this.shapeUpcomingQuery() };
		return await this.bookingModel.countDocuments(search).exec();
	}

	private shapeUpcomingQuery(): T {
		return { bookingStatus: BookingStatus.CONFIRMED, bookingStartAt: { $gt: new Date() } };
	}

	/** Returns null when another request has already cancelled this booking **/
	private async cancelAndReturn(booking: Booking, cancelledBy: ObjectId): Promise<Booking | null> {
		const result = await this.bookingModel
			.findOneAndUpdate(
				{ _id: booking._id, bookingStatus: BookingStatus.CONFIRMED },
				{ $set: { bookingStatus: BookingStatus.CANCELLED, cancelledAt: new Date(), cancelledBy } },
				{ returnDocument: 'after' },
			)
			.lean<Booking>()
			.exec();
		if (!result) return null;

		await this.editBookingStats(result, -1);
		await this.matchService.cancelByBooking(result._id);

		// Everyone except the one who cancelled is told; an admin acts as the system
		const { memberId, ownerId } = result;
		const isAdmin = ![String(memberId), String(ownerId)].includes(String(cancelledBy));
		const authorId = isAdmin ? undefined : cancelledBy;
		const receivers = String(memberId) === String(ownerId) ? [memberId] : [memberId, ownerId];
		for (const receiverId of receivers) {
			await this.notifyBooking(result, NotificationType.BOOKING_CANCELLED, receiverId, authorId);
		}
		return result;
	}

	private async notifyBooking(
		booking: Booking,
		notificationType: NotificationType,
		receiverId: ObjectId,
		authorId?: ObjectId,
	): Promise<void> {
		const { bookingDate, bookingHour, fieldId } = booking;
		const field = await this.fieldModel.findOne({ _id: fieldId }).lean<SportField>().exec();
		await this.notificationService.notify({
			notificationType,
			notificationGroup: NotificationGroup.BOOKING,
			notificationTitle: notificationType === NotificationType.BOOKING_CREATED ? 'New booking' : 'Booking cancelled',
			notificationDesc: `${field?.fieldTitle}, ${bookingDate} ${bookingHour}:00 - ${bookingHour + 1}:00`,
			authorId,
			receiverId,
			fieldId,
			bookingId: booking._id,
		});
	}

	private async editBookingStats(booking: Booking, modifier: number): Promise<void> {
		await Promise.all([
			this.fieldModel.updateOne({ _id: booking.fieldId }, { $inc: { fieldBookings: modifier } }).exec(),
			this.memberModel.updateOne({ _id: booking.memberId }, { $inc: { memberBookings: modifier } }).exec(),
		]);
	}

	private async findVisibleField(fieldId: string): Promise<SportField> {
		const field = await this.fieldModel
			.findOne({ _id: shapeIntoMongoObjectId(fieldId), fieldStatus: { $in: visibleFieldStatuses } })
			.lean<SportField>()
			.exec();
		if (!field) throw new NotFoundException(Message.NO_DATA_FOUND);
		return field;
	}

	/** Why this slot can not be booked, or null when it can **/
	private findSlotProblem(field: SportField, date: string, hour: number): Message | null {
		const isClosed =
			field.fieldStatus !== FieldStatus.ACTIVE ||
			field.fieldClosedDates.includes(date) ||
			hour < field.fieldOpenHour ||
			hour >= field.fieldCloseHour;
		if (isClosed) return Message.FIELD_CLOSED;
		if (shapeKoreanTime(date, hour) <= new Date()) return Message.SLOT_IN_PAST;
		if (date > getKoreanDate(bookingMaxDays)) return Message.SLOT_TOO_FAR;
		return null;
	}

	private shapeMatchQuery(input: AllBookingsInquiry): T {
		const { bookingStatus, fieldId, bookingDate } = input.search;
		const match: T = {};
		if (bookingStatus) match.bookingStatus = bookingStatus;
		if (fieldId) match.fieldId = shapeIntoMongoObjectId(fieldId);
		if (bookingDate) match.bookingDate = bookingDate;
		return match;
	}

	private async findBookings(match: T, input: BookingsInquiry | AllBookingsInquiry): Promise<Bookings> {
		const { page, limit, direction } = input;
		const sorting: T = { bookingStartAt: direction ?? Direction.DESC, _id: Direction.DESC };

		const result = await this.bookingModel
			.aggregate([
				{ $match: match },
				{ $sort: sorting },
				{
					$facet: {
						list: [
							{ $skip: (page - 1) * limit },
							{ $limit: limit },
							...lookupBookingField,
							...lookupBookingOwner,
							lookupMember,
							unwindMember,
						],
						metaCounter: [{ $count: 'total' }],
					},
				},
			])
			.exec();
		return result[0];
	}
}

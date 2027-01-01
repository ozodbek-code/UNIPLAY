import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Booking } from '../../uniplay-api/src/libs/dto/booking/booking';
import { SportField } from '../../uniplay-api/src/libs/dto/field/field';
import { Match } from '../../uniplay-api/src/libs/dto/match/match';
import { Member } from '../../uniplay-api/src/libs/dto/member/member';
import { Notification } from '../../uniplay-api/src/libs/dto/notification/notification';
import { BookingStatus } from '../../uniplay-api/src/libs/enums/booking.enum';
import { FieldStatus } from '../../uniplay-api/src/libs/enums/field.enum';
import { MatchStatus } from '../../uniplay-api/src/libs/enums/match.enum';
import { MemberStatus, MemberType } from '../../uniplay-api/src/libs/enums/member.enum';
import { NotificationGroup, NotificationType } from '../../uniplay-api/src/libs/enums/notification.enum';
import { addHours } from '../../uniplay-api/src/libs/time';
import { bookingReminderHours } from './lib/config';

@Injectable()
export class BatchService {
	constructor(
		@InjectModel('Booking') private readonly bookingModel: Model<Booking>,
		@InjectModel('Field') private readonly fieldModel: Model<SportField>,
		@InjectModel('Match') private readonly matchModel: Model<Match>,
		@InjectModel('Member') private readonly memberModel: Model<Member>,
		@InjectModel('Notification') private readonly notificationModel: Model<Notification>,
	) {}

	/** Finished games: CONFIRMED -> COMPLETED **/
	public async completeBookings(): Promise<number> {
		const result = await this.bookingModel
			.updateMany(
				{ bookingStatus: BookingStatus.CONFIRMED, bookingEndAt: { $lte: new Date() } },
				{ bookingStatus: BookingStatus.COMPLETED },
			)
			.exec();
		return result.modifiedCount;
	}

	public async sendBookingReminders(): Promise<number> {
		const now = new Date();
		const bookings = await this.bookingModel
			.find({
				bookingStatus: BookingStatus.CONFIRMED,
				reminderSent: false,
				bookingStartAt: { $gt: now, $lte: addHours(now, bookingReminderHours) },
				$expr: {
					$and: [
						// an owner who reserved the own field needs no reminder
						{ $ne: ['$memberId', '$ownerId'] },
						// neither does a player who booked only a moment ago
						{
							$lt: [
								'$createdAt',
								{ $dateSubtract: { startDate: '$bookingStartAt', unit: 'hour', amount: bookingReminderHours } },
							],
						},
					],
				},
			})
			.lean<Booking[]>()
			.exec();

		let count = 0;
		for (const booking of bookings) if (await this.sendReminder(booking)) count++;
		return count;
	}

	/** Players who joined a match have no booking of their own **/
	public async sendMatchReminders(): Promise<number> {
		const now = new Date();
		const search = {
			matchStatus: MatchStatus.OPEN,
			reminderSent: false,
			matchStartAt: { $gt: now, $lte: addHours(now, bookingReminderHours) },
		};
		const matches = await this.matchModel.find(search).lean<Match[]>().exec();

		let count = 0;
		for (const match of matches) {
			const { _id, matchDate, matchHour, fieldId, bookingId } = match;
			// Marked first, as with bookings. The players are read now: the list could change a moment ago
			const claimed = await this.matchModel
				.findOneAndUpdate({ _id, ...search }, { reminderSent: true })
				.lean<Match>()
				.exec();
			if (!claimed?.matchPlayers.length) continue;

			try {
				const field = await this.fieldModel.findOne({ _id: fieldId }).lean<SportField>().exec();
				await this.notificationModel.insertMany(
					claimed.matchPlayers.map((receiverId) => ({
						notificationType: NotificationType.MATCH_REMINDER,
						notificationGroup: NotificationGroup.MATCH,
						notificationTitle: 'Your match starts soon',
						notificationDesc: `${field?.fieldTitle}, ${matchDate} ${matchHour}:00 - ${matchHour + 1}:00`,
						receiverId,
						fieldId,
						bookingId,
						matchId: _id,
					})),
				);
				count += claimed.matchPlayers.length;
			} catch (err) {
				await this.matchModel.updateOne({ _id }, { reminderSent: false }).exec();
				throw err;
			}
		}
		return count;
	}

	/** Ranks are used for the "top fields" and "top owners" lists **/
	public async updateTopRanks(): Promise<number> {
		const result = await this.fieldModel
			.updateMany(
				{ fieldStatus: FieldStatus.ACTIVE },
				[
					{
						$set: {
							fieldRank: {
								$round: {
									$add: [
										{ $multiply: ['$fieldBookings', 3] },
										{ $multiply: ['$fieldLikes', 2] },
										{ $multiply: ['$fieldRating', 10] },
										'$fieldViews',
									],
								},
							},
						},
					},
				],
				{ updatePipeline: true, timestamps: false },
			)
			.exec();

		await this.updateOwnerRanks();
		return result.matchedCount;
	}

	public getHello(): string {
		return 'Welcome to UNIPLAY BATCH Server!';
	}

	private async sendReminder(booking: Booking): Promise<boolean> {
		const { _id, bookingDate, bookingHour, fieldId, memberId } = booking;

		// Marked first: two batch servers can not send the same reminder twice
		const claimed = await this.bookingModel
			.findOneAndUpdate({ _id, bookingStatus: BookingStatus.CONFIRMED, reminderSent: false }, { reminderSent: true })
			.exec();
		if (!claimed) return false;

		try {
			const field = await this.fieldModel.findOne({ _id: fieldId }).lean<SportField>().exec();
			await this.notificationModel.create({
				notificationType: NotificationType.BOOKING_REMINDER,
				notificationGroup: NotificationGroup.BOOKING,
				notificationTitle: 'Your game starts soon',
				notificationDesc: `${field?.fieldTitle}, ${bookingDate} ${bookingHour}:00 - ${bookingHour + 1}:00`,
				receiverId: memberId,
				fieldId,
				bookingId: _id,
			});
			return true;
		} catch (err) {
			// not sent: the next run tries again
			await this.bookingModel.updateOne({ _id }, { reminderSent: false }).exec();
			throw err;
		}
	}

	/** Own likes and views plus the ranks of all active fields **/
	private async updateOwnerRanks(): Promise<void> {
		await this.memberModel
			.aggregate([
				{ $match: { memberType: MemberType.OWNER, memberStatus: MemberStatus.ACTIVE } },
				{
					$lookup: {
						from: 'fields',
						localField: '_id',
						foreignField: 'memberId',
						pipeline: [{ $match: { fieldStatus: FieldStatus.ACTIVE } }, { $project: { fieldRank: 1 } }],
						as: 'fields',
					},
				},
				{
					$project: {
						memberRank: {
							$add: [{ $sum: '$fields.fieldRank' }, { $multiply: ['$memberLikes', 2] }, '$memberViews'],
						},
					},
				},
				{ $merge: { into: 'members', on: '_id', whenMatched: 'merge', whenNotMatched: 'discard' } },
			])
			.exec();
	}
}

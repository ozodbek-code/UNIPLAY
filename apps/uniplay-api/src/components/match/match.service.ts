import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, ObjectId } from 'mongoose';
import {
	addPlacesLeft,
	isDuplicateError,
	lookupBookingField,
	lookupMember,
	lookupPlayers,
	lookupPublicMember,
	lookupPublicPlayers,
	shapeIntoMongoObjectId,
	unwindMember,
} from '../../libs/config';
import { Booking } from '../../libs/dto/booking/booking';
import { OrdinaryInquiry } from '../../libs/dto/field/field.input';
import { Match, Matches } from '../../libs/dto/match/match';
import { MatchesInquiry, MatchInput } from '../../libs/dto/match/match.input';
import { Member } from '../../libs/dto/member/member';
import { BookingStatus } from '../../libs/enums/booking.enum';
import { Message } from '../../libs/enums/common.enum';
import { MatchStatus } from '../../libs/enums/match.enum';
import { MemberType } from '../../libs/enums/member.enum';
import { NotificationGroup, NotificationType } from '../../libs/enums/notification.enum';
import { T } from '../../libs/types/common';
import { NotificationService } from '../notification/notification.service';

@Injectable()
export class MatchService {
	constructor(
		@InjectModel('Match') private readonly matchModel: Model<Match>,
		@InjectModel('Booking') private readonly bookingModel: Model<Booking>,
		private readonly notificationService: NotificationService,
	) {}

	public async getMatches(input: MatchesInquiry): Promise<Matches> {
		const { page, limit, search } = input;
		const match: T = { ...this.shapeUpcomingQuery(), $expr: this.hasPlaces };
		if (search.matchDate) match.matchDate = search.matchDate;
		if (search.fieldId) match.fieldId = shapeIntoMongoObjectId(search.fieldId);

		const fieldMatch: T = {};
		if (search.locationList?.length) fieldMatch['fieldData.fieldLocation'] = { $in: search.locationList };
		if (search.typeList?.length) fieldMatch['fieldData.fieldType'] = { $in: search.typeList };

		const result = await this.matchModel
			.aggregate([
				{ $match: match },
				{ $sort: { matchStartAt: 1, _id: 1 } },
				...lookupBookingField,
				{ $match: fieldMatch },
				{
					$facet: {
						list: [
							{ $skip: (page - 1) * limit },
							{ $limit: limit },
							lookupPublicMember,
							unwindMember,
							lookupPublicPlayers,
							addPlacesLeft,
						],
						metaCounter: [{ $count: 'total' }],
					},
				},
			])
			.exec();
		return result[0];
	}

	public async getMatch(memberId: ObjectId | null, matchId: ObjectId): Promise<Match> {
		const target = await this.matchModel.findOne({ _id: matchId }).lean<Match>().exec();
		if (!target) throw new NotFoundException(Message.NO_DATA_FOUND);

		// People of the same match see each other's phone to agree on details
		const people = [target.memberId, ...target.matchPlayers].map(String);
		const isInside = people.includes(String(memberId));

		const result = await this.matchModel
			.aggregate([
				{ $match: { _id: matchId } },
				...lookupBookingField,
				isInside ? lookupMember : lookupPublicMember,
				unwindMember,
				isInside ? lookupPlayers : lookupPublicPlayers,
				addPlacesLeft,
			])
			.exec();
		return result[0];
	}

	public async getMyMatches(memberId: ObjectId, input: OrdinaryInquiry): Promise<Matches> {
		const { page, limit } = input;
		const result = await this.matchModel
			.aggregate([
				{ $match: { $or: [{ memberId }, { matchPlayers: memberId }] } },
				{ $sort: { matchStartAt: -1, _id: -1 } },
				{
					$facet: {
						list: [
							{ $skip: (page - 1) * limit },
							{ $limit: limit },
							...lookupBookingField,
							lookupMember,
							unwindMember,
							lookupPlayers,
							addPlacesLeft,
						],
						metaCounter: [{ $count: 'total' }],
					},
				},
			])
			.exec();
		return result[0];
	}

	public async createMatch(memberId: ObjectId, input: MatchInput): Promise<Match> {
		const { matchNeeded, matchDesc } = input;
		const booking = await this.bookingModel
			.findOne({
				_id: shapeIntoMongoObjectId(input.bookingId),
				memberId,
				bookingStatus: BookingStatus.CONFIRMED,
				bookingStartAt: { $gt: new Date() },
			})
			.lean<Booking>()
			.exec();
		if (!booking) throw new NotFoundException(Message.NO_DATA_FOUND);

		let result: Match;
		try {
			result = await this.matchModel.create({
				matchNeeded,
				matchDesc: matchDesc ?? undefined,
				matchDate: booking.bookingDate,
				matchHour: booking.bookingHour,
				matchStartAt: booking.bookingStartAt,
				bookingId: booking._id,
				fieldId: booking.fieldId,
				memberId,
			});
		} catch (err) {
			if (isDuplicateError(err)) throw new BadRequestException(Message.MATCH_EXISTS);
			console.log('Error, createMatch:', err);
			throw new BadRequestException(Message.CREATE_FAILED);
		}

		// The booking could be cancelled at the same moment: then nobody would close this match
		const isBooked = await this.bookingModel
			.exists({ _id: booking._id, bookingStatus: BookingStatus.CONFIRMED })
			.exec();
		if (!isBooked) {
			await this.matchModel.deleteOne({ _id: result._id }).exec();
			throw new NotFoundException(Message.NO_DATA_FOUND);
		}
		return await this.getMatch(memberId, result._id);
	}

	public async joinMatch(memberId: ObjectId, matchId: ObjectId): Promise<Match> {
		const target = await this.matchModel
			.findOne({ _id: matchId, ...this.shapeUpcomingQuery() })
			.lean<Match>()
			.exec();
		if (!target) throw new NotFoundException(Message.NO_DATA_FOUND);

		const people = [target.memberId, ...target.matchPlayers].map(String);
		if (people.includes(String(memberId))) throw new BadRequestException(Message.ALREADY_JOINED);

		const isBusy = await this.matchModel
			.exists({
				matchStatus: MatchStatus.OPEN,
				matchStartAt: target.matchStartAt,
				$or: [{ memberId }, { matchPlayers: memberId }],
			})
			.exec();
		if (isBusy) throw new BadRequestException(Message.ALREADY_PLAYING);

		// One atomic step: two players can not take the same last place
		const result = await this.matchModel
			.findOneAndUpdate(
				{
					_id: matchId,
					...this.shapeUpcomingQuery(),
					memberId: { $ne: memberId },
					matchPlayers: { $ne: memberId },
					$expr: this.hasPlaces,
				},
				{ $push: { matchPlayers: memberId } },
				{ returnDocument: 'after' },
			)
			.lean<Match>()
			.exec();
		if (!result) throw new BadRequestException(Message.MATCH_FULL);

		await this.notifyMatch(result, NotificationType.MATCH_JOINED, result.memberId, memberId);
		return await this.getMatch(memberId, matchId);
	}

	public async leaveMatch(memberId: ObjectId, matchId: ObjectId): Promise<Match> {
		const result = await this.matchModel
			.findOneAndUpdate(
				{ _id: matchId, ...this.shapeUpcomingQuery(), matchPlayers: memberId },
				{ $pull: { matchPlayers: memberId } },
				{ returnDocument: 'after' },
			)
			.lean<Match>()
			.exec();
		if (!result) throw new NotFoundException(Message.NO_DATA_FOUND);

		await this.notifyMatch(result, NotificationType.MATCH_LEFT, result.memberId, memberId);
		return await this.getMatch(memberId, matchId);
	}

	public async cancelMatch(authMember: Member, matchId: ObjectId): Promise<Match> {
		const search: T = { _id: matchId, ...this.shapeUpcomingQuery() };
		if (authMember.memberType !== MemberType.ADMIN) search.memberId = authMember._id;

		const result = await this.closeMatch(search);
		if (!result) throw new NotFoundException(Message.NO_DATA_FOUND);
		return await this.getMatch(authMember._id, matchId);
	}

	/** SHARED: used by BookingService and MemberService **/

	/** Upcoming matches with free places on one day **/
	public async findOpenMatches(fieldIds: ObjectId[], matchDate: string): Promise<Match[]> {
		const match: T = {
			...this.shapeUpcomingQuery(),
			fieldId: { $in: fieldIds },
			matchDate,
			$expr: this.hasPlaces,
		};
		return await this.matchModel.aggregate([{ $match: match }, addPlacesLeft]).exec();
	}

	public async cancelByBooking(bookingId: ObjectId): Promise<void> {
		await this.closeMatch({ bookingId, matchStatus: MatchStatus.OPEN });
	}

	/** A blocked member leaves every upcoming match, so that the places are free again **/
	public async removePlayer(memberId: ObjectId): Promise<void> {
		const matches = await this.matchModel
			.find({ ...this.shapeUpcomingQuery(), matchPlayers: memberId })
			.lean<Match[]>()
			.exec();
		for (const match of matches) await this.leaveMatch(memberId, match._id);
	}

	private readonly hasPlaces: T = { $lt: [{ $size: '$matchPlayers' }, '$matchNeeded'] };

	private shapeUpcomingQuery(): T {
		return { matchStatus: MatchStatus.OPEN, matchStartAt: { $gt: new Date() } };
	}

	private async closeMatch(search: T): Promise<Match | null> {
		const result = await this.matchModel
			.findOneAndUpdate(
				search,
				{ matchStatus: MatchStatus.CANCELLED, cancelledAt: new Date() },
				{ returnDocument: 'after' },
			)
			.lean<Match>()
			.exec();
		if (!result) return null;

		for (const receiverId of result.matchPlayers) {
			await this.notifyMatch(result, NotificationType.MATCH_CANCELLED, receiverId);
		}
		return result;
	}

	private async notifyMatch(
		match: Match,
		notificationType: NotificationType,
		receiverId: ObjectId,
		authorId?: ObjectId,
	): Promise<void> {
		const titles: T = {
			[NotificationType.MATCH_JOINED]: 'A player joined your match',
			[NotificationType.MATCH_LEFT]: 'A player left your match',
			[NotificationType.MATCH_CANCELLED]: 'Match cancelled',
		};
		const { matchDate, matchHour, matchNeeded, matchPlayers } = match;
		await this.notificationService.notify({
			notificationType,
			notificationGroup: NotificationGroup.MATCH,
			notificationTitle: titles[notificationType],
			notificationDesc: `${matchDate} ${matchHour}:00 - ${matchHour + 1}:00, ${matchPlayers.length} of ${matchNeeded} players`,
			authorId,
			receiverId,
			fieldId: match.fieldId,
			bookingId: match.bookingId,
			matchId: match._id,
		});
	}
}

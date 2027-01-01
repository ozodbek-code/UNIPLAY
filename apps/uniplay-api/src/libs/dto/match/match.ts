import { Field, Int, ObjectType } from '@nestjs/graphql';
import type { ObjectId } from 'mongoose';
import { MatchStatus } from '../../enums/match.enum';
import { SportField } from '../field/field';
import { Member, TotalCounter } from '../member/member';

@ObjectType()
export class Match {
	@Field(() => String)
	_id: ObjectId;

	@Field(() => MatchStatus)
	matchStatus: MatchStatus;

	/** How many players are wanted in total **/
	@Field(() => Int)
	matchNeeded: number;

	/** How many of them are still missing **/
	@Field(() => Int)
	matchPlacesLeft: number;

	@Field(() => [String])
	matchPlayers: ObjectId[];

	@Field(() => String, { nullable: true })
	matchDesc?: string;

	@Field(() => String)
	matchDate: string;

	@Field(() => Int)
	matchHour: number;

	@Field(() => Date)
	matchStartAt: Date;

	@Field(() => String)
	bookingId: ObjectId;

	@Field(() => String)
	fieldId: ObjectId;

	@Field(() => String)
	memberId: ObjectId;

	reminderSent: boolean;

	@Field(() => Date, { nullable: true })
	cancelledAt?: Date;

	@Field(() => Date)
	createdAt: Date;

	@Field(() => Date)
	updatedAt: Date;

	/** from aggregation: phone numbers are filled only for people of the same match **/

	@Field(() => SportField, { nullable: true })
	fieldData?: SportField;

	@Field(() => Member, { nullable: true })
	memberData?: Member;

	@Field(() => [Member], { nullable: true })
	playersData?: Member[];
}

@ObjectType()
export class Matches {
	@Field(() => [Match])
	list: Match[];

	@Field(() => [TotalCounter], { nullable: true })
	metaCounter: TotalCounter[];
}

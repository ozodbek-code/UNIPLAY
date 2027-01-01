import { Field, Float, Int, ObjectType } from '@nestjs/graphql';
import type { ObjectId } from 'mongoose';
import { FieldLocation, FieldStatus, FieldType } from '../../enums/field.enum';
import { MeLiked } from '../like/like';
import { Member, TotalCounter } from '../member/member';

/** Named SportField because "Field" is already the GraphQL decorator **/
@ObjectType()
export class SportField {
	@Field(() => String)
	_id: ObjectId;

	@Field(() => FieldType)
	fieldType: FieldType;

	@Field(() => FieldStatus)
	fieldStatus: FieldStatus;

	@Field(() => FieldLocation)
	fieldLocation: FieldLocation;

	@Field(() => String)
	fieldAddress: string;

	@Field(() => String)
	fieldTitle: string;

	@Field(() => Int)
	fieldPrice: number;

	@Field(() => [String])
	fieldImages: string[];

	@Field(() => String, { nullable: true })
	fieldDesc?: string;

	@Field(() => Int)
	fieldOpenHour: number;

	@Field(() => Int)
	fieldCloseHour: number;

	@Field(() => [String])
	fieldClosedDates: string[];

	@Field(() => Boolean)
	fieldParking: boolean;

	@Field(() => Boolean)
	fieldShower: boolean;

	@Field(() => Boolean)
	fieldLighting: boolean;

	@Field(() => Boolean)
	fieldIndoor: boolean;

	@Field(() => Float)
	fieldRating: number;

	@Field(() => Int)
	fieldReviews: number;

	@Field(() => Int)
	fieldBookings: number;

	@Field(() => Int)
	fieldLikes: number;

	@Field(() => Int)
	fieldViews: number;

	@Field(() => Int)
	fieldRank: number;

	@Field(() => String)
	memberId: ObjectId;

	@Field(() => Date, { nullable: true })
	deletedAt?: Date;

	@Field(() => Date)
	createdAt: Date;

	@Field(() => Date)
	updatedAt: Date;

	/** from aggregation **/

	@Field(() => [MeLiked], { nullable: true })
	meLiked?: MeLiked[];

	@Field(() => Member, { nullable: true })
	memberData?: Member;
}

@ObjectType()
export class SportFields {
	@Field(() => [SportField])
	list: SportField[];

	@Field(() => [TotalCounter], { nullable: true })
	metaCounter: TotalCounter[];
}

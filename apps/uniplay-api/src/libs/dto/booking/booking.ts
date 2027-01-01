import { Field, Int, ObjectType } from '@nestjs/graphql';
import type { ObjectId } from 'mongoose';
import { BookingStatus } from '../../enums/booking.enum';
import { SportField } from '../field/field';
import { Member, TotalCounter } from '../member/member';

@ObjectType()
export class Booking {
	@Field(() => String)
	_id: ObjectId;

	@Field(() => BookingStatus)
	bookingStatus: BookingStatus;

	@Field(() => String)
	bookingDate: string;

	@Field(() => Int)
	bookingHour: number;

	@Field(() => Date)
	bookingStartAt: Date;

	@Field(() => Date)
	bookingEndAt: Date;

	@Field(() => Int)
	bookingPrice: number;

	@Field(() => String)
	fieldId: ObjectId;

	@Field(() => String)
	memberId: ObjectId;

	@Field(() => String)
	ownerId: ObjectId;

	reminderSent: boolean;

	@Field(() => Date, { nullable: true })
	cancelledAt?: Date;

	@Field(() => String, { nullable: true })
	cancelledBy?: ObjectId;

	@Field(() => Date)
	createdAt: Date;

	@Field(() => Date)
	updatedAt: Date;

	/** from aggregation **/

	@Field(() => SportField, { nullable: true })
	fieldData?: SportField;

	/** Player **/
	@Field(() => Member, { nullable: true })
	memberData?: Member;

	@Field(() => Member, { nullable: true })
	ownerData?: Member;
}

@ObjectType()
export class Bookings {
	@Field(() => [Booking])
	list: Booking[];

	@Field(() => [TotalCounter], { nullable: true })
	metaCounter: TotalCounter[];
}

@ObjectType()
export class BookingSlot {
	/** Korean hour: 18 means 18:00 - 19:00 **/
	@Field(() => Int)
	hour: number;

	@Field(() => Boolean)
	isAvailable: boolean;
}

@ObjectType()
export class FieldSchedule {
	@Field(() => String)
	fieldId: ObjectId;

	@Field(() => String)
	bookingDate: string;

	@Field(() => Int)
	fieldPrice: number;

	@Field(() => [BookingSlot])
	slots: BookingSlot[];
}

/** One hour of a field on the city map **/
@ObjectType()
export class CitySlot extends BookingSlot {
	/** Filled when this hour is booked by the one who asks **/
	@Field(() => String, { nullable: true })
	bookingId?: ObjectId;

	/** Filled when the players of this hour are looking for more people **/
	@Field(() => String, { nullable: true })
	matchId?: ObjectId;

	@Field(() => Int, { nullable: true })
	matchPlacesLeft?: number;
}

@ObjectType()
export class CityField {
	@Field(() => SportField)
	fieldData: SportField;

	@Field(() => [CitySlot])
	slots: CitySlot[];
}

@ObjectType()
export class CitySchedule {
	@Field(() => String)
	bookingDate: string;

	@Field(() => [CityField])
	list: CityField[];

	@Field(() => [TotalCounter], { nullable: true })
	metaCounter: TotalCounter[];
}

import { Field, InputType, Int } from '@nestjs/graphql';
import { Type } from 'class-transformer';
import { IsISO8601, IsNotEmpty, IsOptional, Matches, Max, Min, ValidateNested } from 'class-validator';
import { dateFormat } from '../../config';
import { BookingStatus } from '../../enums/booking.enum';
import { Direction } from '../../enums/common.enum';
import { FieldLocation, FieldType } from '../../enums/field.enum';
import { OrdinaryInquiry } from '../field/field.input';

@InputType()
export class ScheduleInquiry {
	@IsNotEmpty()
	@Field(() => String)
	fieldId: string;

	/** Korean date: YYYY-MM-DD **/
	@Matches(dateFormat)
	@IsISO8601({ strict: true })
	@Field(() => String)
	bookingDate: string;
}

@InputType()
export class BookingInput extends ScheduleInquiry {
	/** Korean hour: 18 means 18:00 - 19:00 **/
	@IsNotEmpty()
	@Min(0)
	@Max(23)
	@Field(() => Int)
	bookingHour: number;
}

/** All hours of one day for the fields of a city: the best ranked fields come first **/
@InputType()
export class CityScheduleInquiry extends OrdinaryInquiry {
	@IsNotEmpty()
	@Field(() => FieldLocation)
	fieldLocation: FieldLocation;

	/** Korean date: YYYY-MM-DD **/
	@Matches(dateFormat)
	@IsISO8601({ strict: true })
	@Field(() => String)
	bookingDate: string;

	@IsOptional()
	@Field(() => [FieldType], { nullable: true })
	typeList?: FieldType[];
}

/** PLAYER **/

@InputType()
export class BISearch {
	@IsOptional()
	@Field(() => BookingStatus, { nullable: true })
	bookingStatus?: BookingStatus;
}

@InputType()
export class BookingsInquiry extends OrdinaryInquiry {
	/** Order by playing time **/
	@IsOptional()
	@Field(() => Direction, { nullable: true })
	direction?: Direction;

	@IsNotEmpty()
	@ValidateNested()
	@Type(() => BISearch)
	@Field(() => BISearch)
	search: BISearch;
}

/** OWNER & ADMIN **/

@InputType()
export class ABISearch extends BISearch {
	@IsOptional()
	@Field(() => String, { nullable: true })
	fieldId?: string;

	@IsOptional()
	@Matches(dateFormat)
	@Field(() => String, { nullable: true })
	bookingDate?: string;
}

@InputType()
export class AllBookingsInquiry extends OrdinaryInquiry {
	@IsOptional()
	@Field(() => Direction, { nullable: true })
	direction?: Direction;

	@IsNotEmpty()
	@ValidateNested()
	@Type(() => ABISearch)
	@Field(() => ABISearch)
	search: ABISearch;
}

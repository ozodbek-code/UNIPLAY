import { Field, InputType, Int } from '@nestjs/graphql';
import { Type } from 'class-transformer';
import {
	ArrayMaxSize,
	ArrayMinSize,
	ArrayUnique,
	IsIn,
	IsISO8601,
	IsNotEmpty,
	IsOptional,
	Length,
	Matches,
	Max,
	Min,
	ValidateNested,
} from 'class-validator';
import { availableFieldOptions, availableFieldSorts, dateFormat, fieldImageFormat } from '../../config';
import { Direction } from '../../enums/common.enum';
import { FieldLocation, FieldStatus, FieldType } from '../../enums/field.enum';

@InputType()
export class FieldInput {
	@IsNotEmpty()
	@Field(() => FieldType)
	fieldType: FieldType;

	@IsNotEmpty()
	@Field(() => FieldLocation)
	fieldLocation: FieldLocation;

	@IsNotEmpty()
	@Length(3, 100)
	@Field(() => String)
	fieldAddress: string;

	@IsNotEmpty()
	@Length(3, 100)
	@Field(() => String)
	fieldTitle: string;

	/** KRW per hour **/
	@IsNotEmpty()
	@Min(0)
	@Field(() => Int)
	fieldPrice: number;

	/** Urls returned by imagesUploader with target "field" **/
	@ArrayMinSize(1)
	@ArrayMaxSize(10)
	@Matches(fieldImageFormat, { each: true })
	@Field(() => [String])
	fieldImages: string[];

	@IsOptional()
	@Length(5, 1000)
	@Field(() => String, { nullable: true })
	fieldDesc?: string;

	@IsNotEmpty()
	@Min(0)
	@Max(23)
	@Field(() => Int)
	fieldOpenHour: number;

	@IsNotEmpty()
	@Min(1)
	@Max(24)
	@Field(() => Int)
	fieldCloseHour: number;

	/** Days off: YYYY-MM-DD **/
	@IsOptional()
	@ArrayMaxSize(366)
	@ArrayUnique()
	@Matches(dateFormat, { each: true })
	@IsISO8601({ strict: true }, { each: true })
	@Field(() => [String], { nullable: true })
	fieldClosedDates?: string[];

	@IsOptional()
	@Field(() => Boolean, { nullable: true })
	fieldParking?: boolean;

	@IsOptional()
	@Field(() => Boolean, { nullable: true })
	fieldShower?: boolean;

	@IsOptional()
	@Field(() => Boolean, { nullable: true })
	fieldLighting?: boolean;

	@IsOptional()
	@Field(() => Boolean, { nullable: true })
	fieldIndoor?: boolean;
}

/** PAGINATION **/

@InputType()
export class OrdinaryInquiry {
	@IsNotEmpty()
	@Min(1)
	@Field(() => Int)
	page: number;

	@IsNotEmpty()
	@Min(1)
	@Max(100)
	@Field(() => Int)
	limit: number;
}

@InputType()
export class SortedFieldsInquiry extends OrdinaryInquiry {
	@IsOptional()
	@IsIn(availableFieldSorts)
	@Field(() => String, { nullable: true })
	sort?: string;

	@IsOptional()
	@Field(() => Direction, { nullable: true })
	direction?: Direction;
}

/** PUBLIC SEARCH **/

@InputType()
export class PricesRange {
	@Field(() => Int)
	start: number;

	@Field(() => Int)
	end: number;
}

@InputType()
export class FISearch {
	@IsOptional()
	@Field(() => String, { nullable: true })
	memberId?: string;

	@IsOptional()
	@Field(() => [FieldLocation], { nullable: true })
	locationList?: FieldLocation[];

	@IsOptional()
	@Field(() => [FieldType], { nullable: true })
	typeList?: FieldType[];

	/** The field must have all of the chosen options **/
	@IsOptional()
	@IsIn(availableFieldOptions, { each: true })
	@Field(() => [String], { nullable: true })
	options?: string[];

	@IsOptional()
	@Field(() => PricesRange, { nullable: true })
	pricesRange?: PricesRange;

	@IsOptional()
	@Field(() => String, { nullable: true })
	text?: string;
}

@InputType()
export class FieldsInquiry extends SortedFieldsInquiry {
	@IsNotEmpty()
	@ValidateNested()
	@Type(() => FISearch)
	@Field(() => FISearch)
	search: FISearch;
}

/** OWNER **/

@InputType()
export class OFISearch {
	@IsOptional()
	@IsIn([FieldStatus.PENDING, FieldStatus.ACTIVE, FieldStatus.CLOSED])
	@Field(() => FieldStatus, { nullable: true })
	fieldStatus?: FieldStatus;
}

@InputType()
export class OwnerFieldsInquiry extends SortedFieldsInquiry {
	@IsNotEmpty()
	@ValidateNested()
	@Type(() => OFISearch)
	@Field(() => OFISearch)
	search: OFISearch;
}

/** ADMIN **/

@InputType()
export class AFISearch {
	@IsOptional()
	@Field(() => FieldStatus, { nullable: true })
	fieldStatus?: FieldStatus;

	@IsOptional()
	@Field(() => [FieldLocation], { nullable: true })
	locationList?: FieldLocation[];

	@IsOptional()
	@Field(() => [FieldType], { nullable: true })
	typeList?: FieldType[];

	@IsOptional()
	@Field(() => String, { nullable: true })
	text?: string;
}

@InputType()
export class AllFieldsInquiry extends SortedFieldsInquiry {
	@IsNotEmpty()
	@ValidateNested()
	@Type(() => AFISearch)
	@Field(() => AFISearch)
	search: AFISearch;
}

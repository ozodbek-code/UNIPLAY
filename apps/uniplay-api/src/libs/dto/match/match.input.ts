import { Field, InputType, Int } from '@nestjs/graphql';
import { Type } from 'class-transformer';
import { IsNotEmpty, IsOptional, Length, Matches, Max, Min, ValidateNested } from 'class-validator';
import { dateFormat } from '../../config';
import { FieldLocation, FieldType } from '../../enums/field.enum';
import { OrdinaryInquiry } from '../field/field.input';

@InputType()
export class MatchInput {
	@IsNotEmpty()
	@Field(() => String)
	bookingId: string;

	@IsNotEmpty()
	@Min(1)
	@Max(20)
	@Field(() => Int)
	matchNeeded: number;

	@IsOptional()
	@Length(1, 300)
	@Field(() => String, { nullable: true })
	matchDesc?: string;
}

@InputType()
export class MTISearch {
	@IsOptional()
	@Field(() => [FieldLocation], { nullable: true })
	locationList?: FieldLocation[];

	@IsOptional()
	@Field(() => [FieldType], { nullable: true })
	typeList?: FieldType[];

	@IsOptional()
	@Matches(dateFormat)
	@Field(() => String, { nullable: true })
	matchDate?: string;

	@IsOptional()
	@Field(() => String, { nullable: true })
	fieldId?: string;
}

/** Only upcoming matches with free places, the nearest first **/
@InputType()
export class MatchesInquiry extends OrdinaryInquiry {
	@IsNotEmpty()
	@ValidateNested()
	@Type(() => MTISearch)
	@Field(() => MTISearch)
	search: MTISearch;
}

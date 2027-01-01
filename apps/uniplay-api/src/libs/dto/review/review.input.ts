import { Field, InputType, Int } from '@nestjs/graphql';
import { IsIn, IsNotEmpty, IsOptional, Length, Max, Min } from 'class-validator';
import { availableReviewSorts } from '../../config';
import { Direction } from '../../enums/common.enum';
import { OrdinaryInquiry } from '../field/field.input';

@InputType()
export class ReviewInput {
	@IsNotEmpty()
	@Field(() => String)
	fieldId: string;

	@IsNotEmpty()
	@Min(1)
	@Max(5)
	@Field(() => Int)
	reviewRating: number;

	@IsNotEmpty()
	@Length(1, 500)
	@Field(() => String)
	reviewContent: string;
}

@InputType()
export class RISearch {
	@IsNotEmpty()
	@Field(() => String)
	fieldId: string;
}

@InputType()
export class ReviewsInquiry extends OrdinaryInquiry {
	@IsOptional()
	@IsIn(availableReviewSorts)
	@Field(() => String, { nullable: true })
	sort?: string;

	@IsOptional()
	@Field(() => Direction, { nullable: true })
	direction?: Direction;

	@IsNotEmpty()
	@Field(() => RISearch)
	search: RISearch;
}

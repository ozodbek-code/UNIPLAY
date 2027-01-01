import { Field, InputType, OmitType, PartialType } from '@nestjs/graphql';
import { IsNotEmpty } from 'class-validator';
import { ReviewInput } from './review.input';

@InputType()
export class ReviewUpdate extends PartialType(OmitType(ReviewInput, ['fieldId'] as const)) {
	@IsNotEmpty()
	@Field(() => String)
	_id: string;
}

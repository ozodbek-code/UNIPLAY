import { Field, InputType, PartialType } from '@nestjs/graphql';
import { IsIn, IsNotEmpty, IsOptional } from 'class-validator';
import { FieldStatus } from '../../enums/field.enum';
import { FieldInput } from './field.input';

/** Every property of FieldInput, but optional **/
@InputType()
export class FieldUpdate extends PartialType(FieldInput) {
	@IsNotEmpty()
	@Field(() => String)
	_id: string;

	/** PENDING can not be chosen: approval belongs to the admin **/
	@IsOptional()
	@IsIn([FieldStatus.ACTIVE, FieldStatus.CLOSED, FieldStatus.DELETE])
	@Field(() => FieldStatus, { nullable: true })
	fieldStatus?: FieldStatus;
}

@InputType()
export class FieldUpdateByAdmin {
	@IsNotEmpty()
	@Field(() => String)
	_id: string;

	@IsNotEmpty()
	@Field(() => FieldStatus)
	fieldStatus: FieldStatus;
}

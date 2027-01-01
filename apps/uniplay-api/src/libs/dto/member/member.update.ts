import { Field, InputType } from '@nestjs/graphql';
import { IsNotEmpty, IsOptional, Length, Matches } from 'class-validator';
import { MemberStatus, MemberType } from '../../enums/member.enum';

/** What members can change about themselves: type and status are not here on purpose **/
@InputType()
export class MemberUpdate {
	@IsOptional()
	@Matches(/^\+?\d{9,15}$/, { message: 'memberPhone must contain 9-15 digits' })
	@Field(() => String, { nullable: true })
	memberPhone?: string;

	@IsOptional()
	@Length(3, 12)
	@Field(() => String, { nullable: true })
	memberNick?: string;

	/** New password: currentPassword must be sent together with it **/
	@IsOptional()
	@Length(8, 30)
	@Field(() => String, { nullable: true })
	memberPassword?: string;

	@IsOptional()
	@Field(() => String, { nullable: true })
	currentPassword?: string;

	@IsOptional()
	@Length(3, 100)
	@Field(() => String, { nullable: true })
	memberFullName?: string;

	@IsOptional()
	@Length(0, 200)
	@Field(() => String, { nullable: true })
	memberImage?: string;

	@IsOptional()
	@Length(0, 200)
	@Field(() => String, { nullable: true })
	memberAddress?: string;

	@IsOptional()
	@Length(0, 500)
	@Field(() => String, { nullable: true })
	memberDesc?: string;
}

@InputType()
export class MemberUpdateByAdmin {
	@IsNotEmpty()
	@Field(() => String)
	_id: string;

	@IsOptional()
	@Field(() => MemberType, { nullable: true })
	memberType?: MemberType;

	@IsOptional()
	@Field(() => MemberStatus, { nullable: true })
	memberStatus?: MemberStatus;
}

import { UseGuards } from '@nestjs/common';
import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import type { ObjectId } from 'mongoose';
import { shapeIntoMongoObjectId } from '../../libs/config';
import { SportField, SportFields } from '../../libs/dto/field/field';
import {
	AllFieldsInquiry,
	FieldInput,
	FieldsInquiry,
	OrdinaryInquiry,
	OwnerFieldsInquiry,
} from '../../libs/dto/field/field.input';
import { FieldUpdate, FieldUpdateByAdmin } from '../../libs/dto/field/field.update';
import { Member } from '../../libs/dto/member/member';
import { MemberType } from '../../libs/enums/member.enum';
import { AuthMember } from '../auth/decorators/authMember.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { AuthGuard } from '../auth/guards/auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { WithoutGuard } from '../auth/guards/without.guard';
import { FieldService } from './field.service';

@Resolver()
export class FieldResolver {
	constructor(private readonly fieldService: FieldService) {}

	@UseGuards(WithoutGuard)
	@Query(() => SportField)
	public async getField(@Args('fieldId') input: string, @AuthMember() authMember: Member | null): Promise<SportField> {
		return await this.fieldService.getField(authMember, shapeIntoMongoObjectId(input));
	}

	@UseGuards(WithoutGuard)
	@Query(() => SportFields)
	public async getFields(
		@Args('input') input: FieldsInquiry,
		@AuthMember('_id') memberId: ObjectId | null,
	): Promise<SportFields> {
		return await this.fieldService.getFields(memberId, input);
	}

	@UseGuards(AuthGuard)
	@Mutation(() => SportField)
	public async likeTargetField(
		@Args('fieldId') input: string,
		@AuthMember('_id') memberId: ObjectId,
	): Promise<SportField> {
		return await this.fieldService.likeTargetField(memberId, shapeIntoMongoObjectId(input));
	}

	@UseGuards(AuthGuard)
	@Query(() => SportFields)
	public async getFavorites(
		@Args('input') input: OrdinaryInquiry,
		@AuthMember('_id') memberId: ObjectId,
	): Promise<SportFields> {
		return await this.fieldService.getFavorites(memberId, input);
	}

	@UseGuards(AuthGuard)
	@Query(() => SportFields)
	public async getVisited(
		@Args('input') input: OrdinaryInquiry,
		@AuthMember('_id') memberId: ObjectId,
	): Promise<SportFields> {
		return await this.fieldService.getVisited(memberId, input);
	}

	/** OWNER **/

	@Roles(MemberType.OWNER)
	@UseGuards(RolesGuard)
	@Mutation(() => SportField)
	public async createField(
		@Args('input') input: FieldInput,
		@AuthMember('_id') memberId: ObjectId,
	): Promise<SportField> {
		return await this.fieldService.createField(memberId, input);
	}

	@Roles(MemberType.OWNER)
	@UseGuards(RolesGuard)
	@Mutation(() => SportField)
	public async updateField(
		@Args('input') input: FieldUpdate,
		@AuthMember('_id') memberId: ObjectId,
	): Promise<SportField> {
		return await this.fieldService.updateField(memberId, input);
	}

	@Roles(MemberType.OWNER)
	@UseGuards(RolesGuard)
	@Query(() => SportFields)
	public async getOwnerFields(
		@Args('input') input: OwnerFieldsInquiry,
		@AuthMember('_id') memberId: ObjectId,
	): Promise<SportFields> {
		return await this.fieldService.getOwnerFields(memberId, input);
	}

	/** ADMIN **/

	@Roles(MemberType.ADMIN)
	@UseGuards(RolesGuard)
	@Query(() => SportFields)
	public async getAllFieldsByAdmin(@Args('input') input: AllFieldsInquiry): Promise<SportFields> {
		return await this.fieldService.getAllFieldsByAdmin(input);
	}

	@Roles(MemberType.ADMIN)
	@UseGuards(RolesGuard)
	@Mutation(() => SportField)
	public async updateFieldByAdmin(
		@Args('input') input: FieldUpdateByAdmin,
		@AuthMember('_id') adminId: ObjectId,
	): Promise<SportField> {
		return await this.fieldService.updateFieldByAdmin(adminId, input);
	}
}

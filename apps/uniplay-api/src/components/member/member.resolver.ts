import { UseGuards } from '@nestjs/common';
import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { Throttle } from '@nestjs/throttler';
import GraphQLUpload from 'graphql-upload/GraphQLUpload.mjs';
import type { ObjectId } from 'mongoose';
import { shapeIntoMongoObjectId } from '../../libs/config';
import { Member, Members } from '../../libs/dto/member/member';
import { LoginInput, MemberInput, MembersInquiry, OwnersInquiry } from '../../libs/dto/member/member.input';
import { MemberUpdate, MemberUpdateByAdmin } from '../../libs/dto/member/member.update';
import { MemberType } from '../../libs/enums/member.enum';
import { strictLimit, uploadLimit } from '../../libs/security';
import { removeImage, saveImage } from '../../libs/upload';
import type { FileUpload } from '../../libs/upload';
import { AuthMember } from '../auth/decorators/authMember.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { AuthGuard } from '../auth/guards/auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { WithoutGuard } from '../auth/guards/without.guard';
import { MemberService } from './member.service';

@Resolver()
export class MemberResolver {
	constructor(private readonly memberService: MemberService) {}

	@Throttle(strictLimit)
	@Mutation(() => Member)
	public async signup(@Args('input') input: MemberInput): Promise<Member> {
		return await this.memberService.signup(input);
	}

	@Throttle(strictLimit)
	@Mutation(() => Member)
	public async login(@Args('input') input: LoginInput): Promise<Member> {
		return await this.memberService.login(input);
	}

	@Throttle(strictLimit)
	@UseGuards(AuthGuard)
	@Mutation(() => Member)
	public async updateMember(
		@Args('input') input: MemberUpdate,
		@AuthMember('_id') memberId: ObjectId,
	): Promise<Member> {
		return await this.memberService.updateMember(memberId, input);
	}

	@UseGuards(WithoutGuard)
	@Query(() => Member)
	public async getMember(@Args('memberId') input: string, @AuthMember() authMember: Member | null): Promise<Member> {
		return await this.memberService.getMember(authMember, shapeIntoMongoObjectId(input));
	}

	@UseGuards(WithoutGuard)
	@Query(() => Members)
	public async getOwners(
		@Args('input') input: OwnersInquiry,
		@AuthMember('_id') memberId: ObjectId | null,
	): Promise<Members> {
		return await this.memberService.getOwners(memberId, input);
	}

	@UseGuards(AuthGuard)
	@Mutation(() => Member)
	public async likeTargetMember(
		@Args('memberId') input: string,
		@AuthMember('_id') memberId: ObjectId,
	): Promise<Member> {
		return await this.memberService.likeTargetMember(memberId, shapeIntoMongoObjectId(input));
	}

	/** ADMIN **/

	@Roles(MemberType.ADMIN)
	@UseGuards(RolesGuard)
	@Query(() => Members)
	public async getAllMembersByAdmin(@Args('input') input: MembersInquiry): Promise<Members> {
		return await this.memberService.getAllMembersByAdmin(input);
	}

	@Roles(MemberType.ADMIN)
	@UseGuards(RolesGuard)
	@Mutation(() => Member)
	public async updateMemberByAdmin(
		@Args('input') input: MemberUpdateByAdmin,
		@AuthMember('_id') adminId: ObjectId,
	): Promise<Member> {
		return await this.memberService.updateMemberByAdmin(adminId, input);
	}

	/** IMAGE UPLOADER: target is "member" or "field" **/

	@Throttle(uploadLimit)
	@UseGuards(AuthGuard)
	@Mutation(() => String)
	public async imageUploader(
		@Args('file', { type: () => GraphQLUpload }) file: FileUpload,
		@Args('target') target: string,
	): Promise<string> {
		return await saveImage(file, target);
	}

	@Throttle(uploadLimit)
	@UseGuards(AuthGuard)
	@Mutation(() => [String])
	public async imagesUploader(
		@Args('files', { type: () => [GraphQLUpload] }) files: Promise<FileUpload>[],
		@Args('target') target: string,
	): Promise<string[]> {
		const results = await Promise.allSettled(files.map(async (file) => await saveImage(await file, target)));
		const urls = results.filter((ele) => ele.status === 'fulfilled').map((ele) => ele.value);

		// All or nothing: when one image fails, the saved ones are removed
		const failed = results.find((ele) => ele.status === 'rejected');
		if (failed) {
			await Promise.all(urls.map(removeImage));
			throw failed.reason;
		}
		return urls;
	}
}

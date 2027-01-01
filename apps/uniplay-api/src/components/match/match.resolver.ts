import { UseGuards } from '@nestjs/common';
import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import type { ObjectId } from 'mongoose';
import { shapeIntoMongoObjectId } from '../../libs/config';
import { OrdinaryInquiry } from '../../libs/dto/field/field.input';
import { Match, Matches } from '../../libs/dto/match/match';
import { MatchesInquiry, MatchInput } from '../../libs/dto/match/match.input';
import { Member } from '../../libs/dto/member/member';
import { AuthMember } from '../auth/decorators/authMember.decorator';
import { AuthGuard } from '../auth/guards/auth.guard';
import { WithoutGuard } from '../auth/guards/without.guard';
import { MatchService } from './match.service';

@Resolver()
export class MatchResolver {
	constructor(private readonly matchService: MatchService) {}

	@Query(() => Matches)
	public async getMatches(@Args('input') input: MatchesInquiry): Promise<Matches> {
		return await this.matchService.getMatches(input);
	}

	@UseGuards(WithoutGuard)
	@Query(() => Match)
	public async getMatch(@Args('matchId') input: string, @AuthMember('_id') memberId: ObjectId | null): Promise<Match> {
		return await this.matchService.getMatch(memberId, shapeIntoMongoObjectId(input));
	}

	/** Matches that the member organizes or has joined **/
	@UseGuards(AuthGuard)
	@Query(() => Matches)
	public async getMyMatches(
		@Args('input') input: OrdinaryInquiry,
		@AuthMember('_id') memberId: ObjectId,
	): Promise<Matches> {
		return await this.matchService.getMyMatches(memberId, input);
	}

	@UseGuards(AuthGuard)
	@Mutation(() => Match)
	public async createMatch(@Args('input') input: MatchInput, @AuthMember('_id') memberId: ObjectId): Promise<Match> {
		return await this.matchService.createMatch(memberId, input);
	}

	@UseGuards(AuthGuard)
	@Mutation(() => Match)
	public async joinMatch(@Args('matchId') input: string, @AuthMember('_id') memberId: ObjectId): Promise<Match> {
		return await this.matchService.joinMatch(memberId, shapeIntoMongoObjectId(input));
	}

	@UseGuards(AuthGuard)
	@Mutation(() => Match)
	public async leaveMatch(@Args('matchId') input: string, @AuthMember('_id') memberId: ObjectId): Promise<Match> {
		return await this.matchService.leaveMatch(memberId, shapeIntoMongoObjectId(input));
	}

	/** The booking stays: only the search for players is over **/
	@UseGuards(AuthGuard)
	@Mutation(() => Match)
	public async cancelMatch(@Args('matchId') input: string, @AuthMember() authMember: Member): Promise<Match> {
		return await this.matchService.cancelMatch(authMember, shapeIntoMongoObjectId(input));
	}
}

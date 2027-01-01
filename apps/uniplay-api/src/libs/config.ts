import { BadRequestException } from '@nestjs/common';
import { ObjectId, Types } from 'mongoose';
import { Message } from './enums/common.enum';
import { T } from './types/common';

/** ENVIRONMENT: the server does not start when a required variable is missing **/
export const validateEnv = (env: T): T => {
	const mongoKey = env.NODE_ENV === 'production' ? 'MONGO_PROD' : 'MONGO_DEV';
	const missing = [mongoKey, 'SECRET_TOKEN'].filter((key) => !env[key]);
	if (missing.length) throw new Error(`Missing environment variables: ${missing.join(', ')}`);
	return env;
};

/** SORTING **/
export const availableMemberSorts = ['createdAt', 'updatedAt', 'memberLikes', 'memberViews'];
export const availableOwnerSorts = [...availableMemberSorts, 'memberRank'];

/** HELPERS **/
export const shapeIntoMongoObjectId = (target: any): ObjectId => {
	if (typeof target !== 'string') return target;
	if (!Types.ObjectId.isValid(target)) throw new BadRequestException(Message.BAD_REQUEST);
	return new Types.ObjectId(target) as unknown as ObjectId;
};

/** User text is searched literally: special characters must not work as a pattern **/
export const shapeIntoSearchRegex = (text: string): RegExp => {
	return new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
};

/** Fields sent as null must not overwrite the saved values **/
export const removeEmptyFields = (input: T): T => {
	return Object.fromEntries(Object.entries(input).filter(([, value]) => value !== null && value !== undefined));
};

export const isDuplicateError = (err: any): boolean => err?.code === 11000;

/** AGGREGATION **/
export const lookupAuthMemberLiked = (memberId: ObjectId | null, targetRefId: string = '$_id') => {
	return {
		$lookup: {
			from: 'likes',
			let: {
				localLikeRefId: targetRefId,
				localMemberId: memberId,
				localMyFavorite: true,
			},
			pipeline: [
				{
					$match: {
						$expr: {
							$and: [{ $eq: ['$likeRefId', '$$localLikeRefId'] }, { $eq: ['$memberId', '$$localMemberId'] }],
						},
					},
				},
				{
					$project: {
						_id: 0,
						memberId: 1,
						likeRefId: 1,
						myFavorite: '$$localMyFavorite',
					},
				},
			],
			as: 'meLiked',
		},
	};
};

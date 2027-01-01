import { BadRequestException } from '@nestjs/common';
import { ObjectId, Types } from 'mongoose';
import { Message } from './enums/common.enum';
import { FieldStatus } from './enums/field.enum';
import { T } from './types/common';

/** ENVIRONMENT: the server does not start when a required variable is missing **/
export const isProduction = (): boolean => process.env.NODE_ENV === 'production';

export const validateEnv = (env: T): T => {
	const required = ['SECRET_TOKEN', ...(isProduction() ? ['MONGO_PROD', 'CLIENT_URL'] : ['MONGO_DEV'])];
	const missing = required.filter((key) => !env[key]);
	if (missing.length) throw new Error(`Missing environment variables: ${missing.join(', ')}`);

	if (isProduction() && env.SECRET_TOKEN.length < 32) {
		throw new Error('SECRET_TOKEN must have at least 32 characters in production');
	}
	return env;
};

/** CLIENT_URL can hold several addresses separated by commas **/
export const allowedOrigins = (): string[] => {
	return (process.env.CLIENT_URL ?? '')
		.split(',')
		.map((ele) => ele.trim().replace(/\/$/, ''))
		.filter(Boolean);
};

/** SORTING **/
export const availableMemberSorts = ['createdAt', 'updatedAt', 'memberLikes', 'memberViews'];
export const availableOwnerSorts = [...availableMemberSorts, 'memberRank'];

export const availableFieldSorts = [
	'createdAt',
	'updatedAt',
	'fieldPrice',
	'fieldRating',
	'fieldBookings',
	'fieldLikes',
	'fieldViews',
	'fieldRank',
];

export const availableReviewSorts = ['createdAt', 'reviewRating'];

/** FIELD **/
export const availableFieldOptions = ['fieldParking', 'fieldShower', 'fieldLighting', 'fieldIndoor'];
export const visibleFieldStatuses = [FieldStatus.ACTIVE, FieldStatus.CLOSED];
export const fieldImageFormat = /^uploads\/field\/[\w-]+\.(png|jpg)$/;
export const dateFormat = /^\d{4}-\d{2}-\d{2}$/;

/** BOOKING **/
export const bookingCancelHours = 3; // players can not cancel later than this before the start
export const bookingMaxDays = 30; // how far ahead a field can be booked
export const bookingMaxUpcoming = 5; // how many upcoming bookings one player can hold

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
export const lookupMember = {
	$lookup: {
		from: 'members',
		localField: 'memberId',
		foreignField: '_id',
		pipeline: [{ $unset: 'memberPassword' }],
		as: 'memberData',
	},
};

/** For pages that everyone can open: the phone stays private **/
export const lookupPublicMember = {
	$lookup: {
		from: 'members',
		localField: 'memberId',
		foreignField: '_id',
		pipeline: [{ $unset: ['memberPassword', 'memberPhone'] }],
		as: 'memberData',
	},
};

export const lookupNotificationAuthor = [
	{
		$lookup: {
			from: 'members',
			localField: 'authorId',
			foreignField: '_id',
			pipeline: [{ $unset: ['memberPassword', 'memberPhone'] }],
			as: 'authorData',
		},
	},
	{ $unwind: { path: '$authorData', preserveNullAndEmptyArrays: true } },
];

const shapePlayersLookup = (hiddenFields: string[]) => ({
	$lookup: {
		from: 'members',
		localField: 'matchPlayers',
		foreignField: '_id',
		pipeline: [{ $unset: hiddenFields }],
		as: 'playersData',
	},
});
export const lookupPlayers = shapePlayersLookup(['memberPassword']);
export const lookupPublicPlayers = shapePlayersLookup(['memberPassword', 'memberPhone']);

export const addPlacesLeft = {
	$addFields: { matchPlacesLeft: { $max: [0, { $subtract: ['$matchNeeded', { $size: '$matchPlayers' }] }] } },
};

export const unwindMember = { $unwind: { path: '$memberData', preserveNullAndEmptyArrays: true } };

export const lookupBookingField = [
	{ $lookup: { from: 'fields', localField: 'fieldId', foreignField: '_id', as: 'fieldData' } },
	{ $unwind: { path: '$fieldData', preserveNullAndEmptyArrays: true } },
];

export const lookupBookingOwner = [
	{
		$lookup: {
			from: 'members',
			localField: 'ownerId',
			foreignField: '_id',
			pipeline: [{ $unset: 'memberPassword' }],
			as: 'ownerData',
		},
	},
	{ $unwind: { path: '$ownerData', preserveNullAndEmptyArrays: true } },
];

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

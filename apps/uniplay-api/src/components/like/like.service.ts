import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, ObjectId } from 'mongoose';
import {
	isDuplicateError,
	lookupAuthMemberLiked,
	lookupMember,
	unwindMember,
	visibleFieldStatuses,
} from '../../libs/config';
import { SportFields } from '../../libs/dto/field/field';
import { OrdinaryInquiry } from '../../libs/dto/field/field.input';
import { Like, MeLiked } from '../../libs/dto/like/like';
import { LikeInput } from '../../libs/dto/like/like.input';
import { Message } from '../../libs/enums/common.enum';
import { LikeGroup } from '../../libs/enums/like.enum';

@Injectable()
export class LikeService {
	constructor(@InjectModel('Like') private readonly likeModel: Model<Like>) {}

	/** Returns how the like counter changes: 1 liked, -1 unliked, 0 nothing changed **/
	public async toggleLike(input: LikeInput): Promise<number> {
		const { memberId, likeRefId } = input;
		const removed = await this.likeModel.findOneAndDelete({ memberId, likeRefId }).exec();
		if (removed) return -1;

		try {
			await this.likeModel.create(input);
			return 1;
		} catch (err) {
			// double click: the other request has already saved this like
			if (isDuplicateError(err)) return 0;
			console.log('Error, toggleLike:', err);
			throw new BadRequestException(Message.CREATE_FAILED);
		}
	}

	public async checkLikeExistence(input: LikeInput): Promise<MeLiked[]> {
		const { memberId, likeRefId } = input;
		const result = await this.likeModel.exists({ memberId, likeRefId }).exec();
		return result ? [{ memberId, likeRefId, myFavorite: true }] : [];
	}

	public async getFavoriteFields(memberId: ObjectId, input: OrdinaryInquiry): Promise<SportFields> {
		const { page, limit } = input;

		const result = await this.likeModel
			.aggregate([
				{ $match: { memberId, likeGroup: LikeGroup.FIELD } },
				{ $sort: { updatedAt: -1, _id: -1 } },
				{ $lookup: { from: 'fields', localField: 'likeRefId', foreignField: '_id', as: 'fieldData' } },
				{ $unwind: '$fieldData' },
				{ $replaceRoot: { newRoot: '$fieldData' } },
				{ $match: { fieldStatus: { $in: visibleFieldStatuses } } },
				{
					$facet: {
						list: [
							{ $skip: (page - 1) * limit },
							{ $limit: limit },
							lookupAuthMemberLiked(memberId),
							lookupMember,
							unwindMember,
						],
						metaCounter: [{ $count: 'total' }],
					},
				},
			])
			.exec();
		return result[0];
	}
}

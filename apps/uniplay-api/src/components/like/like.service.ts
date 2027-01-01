import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { isDuplicateError } from '../../libs/config';
import { Like, MeLiked } from '../../libs/dto/like/like';
import { LikeInput } from '../../libs/dto/like/like.input';
import { Message } from '../../libs/enums/common.enum';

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
}

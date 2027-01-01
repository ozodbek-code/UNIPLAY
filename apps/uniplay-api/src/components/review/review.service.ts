import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, ObjectId } from 'mongoose';
import {
	isDuplicateError,
	lookupPublicMember,
	removeEmptyFields,
	shapeIntoMongoObjectId,
	unwindMember,
} from '../../libs/config';
import { Review, Reviews } from '../../libs/dto/review/review';
import { ReviewInput, ReviewsInquiry } from '../../libs/dto/review/review.input';
import { ReviewUpdate } from '../../libs/dto/review/review.update';
import { Direction, Message } from '../../libs/enums/common.enum';
import { NotificationGroup, NotificationType } from '../../libs/enums/notification.enum';
import { ReviewStatus } from '../../libs/enums/review.enum';
import { T } from '../../libs/types/common';
import { BookingService } from '../booking/booking.service';
import { FieldService } from '../field/field.service';
import { MemberService } from '../member/member.service';
import { NotificationService } from '../notification/notification.service';

@Injectable()
export class ReviewService {
	constructor(
		@InjectModel('Review') private readonly reviewModel: Model<Review>,
		private readonly memberService: MemberService,
		private readonly fieldService: FieldService,
		private readonly bookingService: BookingService,
		private readonly notificationService: NotificationService,
	) {}

	public async createReview(memberId: ObjectId, input: ReviewInput): Promise<Review> {
		const { reviewRating, reviewContent } = input;
		const field = await this.fieldService.findVisibleField(shapeIntoMongoObjectId(input.fieldId));

		// Owners can book their own field, but must not raise its rating
		if (String(field.memberId) === String(memberId)) throw new ForbiddenException(Message.NOT_ALLOWED_REQUEST);

		const hasPlayed = await this.bookingService.hasPlayed(memberId, field._id);
		if (!hasPlayed) throw new BadRequestException(Message.REVIEW_ONLY_AFTER_PLAY);

		let result: Review;
		try {
			result = await this.reviewModel.create({ reviewRating, reviewContent, fieldId: field._id, memberId });
		} catch (err) {
			if (isDuplicateError(err)) throw new BadRequestException(Message.ALREADY_REVIEWED);
			console.log('Error, createReview:', err);
			throw new BadRequestException(Message.CREATE_FAILED);
		}

		await this.updateFieldRating(field._id);
		await this.memberService.memberStatsEditor({ _id: memberId, targetKey: 'memberReviews', modifier: 1 });
		await this.notificationService.notify({
			notificationType: NotificationType.REVIEW,
			notificationGroup: NotificationGroup.FIELD,
			notificationTitle: 'New review',
			notificationDesc: `${field.fieldTitle} received ${reviewRating} out of 5`,
			authorId: memberId,
			receiverId: field.memberId,
			fieldId: field._id,
		});
		return result;
	}

	public async updateReview(memberId: ObjectId, input: ReviewUpdate): Promise<Review> {
		const { _id, ...data }: T = removeEmptyFields(input);
		const search: T = { _id: shapeIntoMongoObjectId(_id), memberId, reviewStatus: ReviewStatus.ACTIVE };

		const result = await this.updateAndReturn(search, data);
		await this.updateFieldRating(result.fieldId);
		return result;
	}

	public async getReviews(input: ReviewsInquiry): Promise<Reviews> {
		const { page, limit, sort, direction, search } = input;
		const match: T = { fieldId: shapeIntoMongoObjectId(search.fieldId), reviewStatus: ReviewStatus.ACTIVE };
		const sorting: T = { [sort ?? 'createdAt']: direction ?? Direction.DESC, _id: Direction.DESC };

		const result = await this.reviewModel
			.aggregate([
				{ $match: match },
				{ $sort: sorting },
				{
					$facet: {
						list: [{ $skip: (page - 1) * limit }, { $limit: limit }, lookupPublicMember, unwindMember],
						metaCounter: [{ $count: 'total' }],
					},
				},
			])
			.exec();
		return result[0];
	}

	/** ADMIN **/

	public async removeReviewByAdmin(reviewId: ObjectId): Promise<Review> {
		const search: T = { _id: reviewId, reviewStatus: ReviewStatus.ACTIVE };
		const result = await this.updateAndReturn(search, { reviewStatus: ReviewStatus.DELETE });

		await this.updateFieldRating(result.fieldId);
		await this.memberService.memberStatsEditor({ _id: result.memberId, targetKey: 'memberReviews', modifier: -1 });
		return result;
	}

	private async updateAndReturn(search: T, data: T): Promise<Review> {
		const result = await this.reviewModel
			.findOneAndUpdate(search, { $set: data }, { returnDocument: 'after', runValidators: true })
			.lean<Review>()
			.exec();
		if (!result) throw new NotFoundException(Message.NO_DATA_FOUND);
		return result;
	}

	/** Calculated again from all active reviews, so the rating can not drift **/
	private async updateFieldRating(fieldId: ObjectId): Promise<void> {
		const result = await this.reviewModel
			.aggregate([
				{ $match: { fieldId, reviewStatus: ReviewStatus.ACTIVE } },
				{ $group: { _id: null, average: { $avg: '$reviewRating' }, total: { $sum: 1 } } },
			])
			.exec();
		const { average, total } = result[0] ?? { average: 0, total: 0 };
		await this.fieldService.setFieldRating(fieldId, Math.round(average * 10) / 10, total);
	}
}

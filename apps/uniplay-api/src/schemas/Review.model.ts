import { Schema } from 'mongoose';
import { ReviewStatus } from '../libs/enums/review.enum';

const ReviewSchema = new Schema(
	{
		reviewStatus: {
			type: String,
			enum: ReviewStatus,
			default: ReviewStatus.ACTIVE,
		},

		reviewRating: {
			type: Number,
			required: true,
			min: 1,
			max: 5,
		},

		reviewContent: {
			type: String,
			required: true,
		},

		fieldId: {
			type: Schema.Types.ObjectId,
			required: true,
			ref: 'Field',
		},

		memberId: {
			type: Schema.Types.ObjectId,
			required: true,
			ref: 'Member',
		},
	},
	{ timestamps: true, collection: 'reviews' },
);

/** One review per member for each field **/
ReviewSchema.index({ memberId: 1, fieldId: 1 }, { unique: true });
ReviewSchema.index({ fieldId: 1, createdAt: -1 });

export default ReviewSchema;

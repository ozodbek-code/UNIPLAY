import { Schema } from 'mongoose';
import { FieldLocation, FieldStatus, FieldType } from '../libs/enums/field.enum';

const FieldSchema = new Schema(
	{
		fieldType: {
			type: String,
			enum: FieldType,
			required: true,
		},

		fieldStatus: {
			type: String,
			enum: FieldStatus,
			default: FieldStatus.PENDING,
		},

		fieldLocation: {
			type: String,
			enum: FieldLocation,
			required: true,
		},

		fieldAddress: {
			type: String,
			required: true,
		},

		fieldTitle: {
			type: String,
			required: true,
		},

		/** KRW per hour **/
		fieldPrice: {
			type: Number,
			required: true,
			min: 0,
		},

		fieldImages: {
			type: [String],
			required: true,
		},

		fieldDesc: {
			type: String,
		},

		/** Korean time: open 9, close 22 means slots from 09:00 to 21:00 **/
		fieldOpenHour: {
			type: Number,
			required: true,
			min: 0,
			max: 23,
		},

		fieldCloseHour: {
			type: Number,
			required: true,
			min: 1,
			max: 24,
		},

		/** Days off: YYYY-MM-DD **/
		fieldClosedDates: {
			type: [String],
			default: [],
		},

		fieldParking: {
			type: Boolean,
			default: false,
		},

		fieldShower: {
			type: Boolean,
			default: false,
		},

		fieldLighting: {
			type: Boolean,
			default: false,
		},

		fieldIndoor: {
			type: Boolean,
			default: false,
		},

		/** Average of active reviews: 0 means no reviews yet **/
		fieldRating: {
			type: Number,
			default: 0,
			min: 0,
			max: 5,
		},

		fieldReviews: {
			type: Number,
			default: 0,
		},

		fieldBookings: {
			type: Number,
			default: 0,
		},

		fieldLikes: {
			type: Number,
			default: 0,
		},

		fieldViews: {
			type: Number,
			default: 0,
		},

		fieldRank: {
			type: Number,
			default: 0,
		},

		memberId: {
			type: Schema.Types.ObjectId,
			required: true,
			ref: 'Member',
		},

		deletedAt: {
			type: Date,
		},
	},
	{ timestamps: true, collection: 'fields' },
);

FieldSchema.index({ fieldStatus: 1, fieldType: 1, fieldLocation: 1 });
FieldSchema.index({ memberId: 1 });

export default FieldSchema;

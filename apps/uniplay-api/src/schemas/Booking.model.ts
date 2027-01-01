import { Schema } from 'mongoose';
import { BookingStatus } from '../libs/enums/booking.enum';

/** One booking is one hour **/
const BookingSchema = new Schema(
	{
		bookingStatus: {
			type: String,
			enum: BookingStatus,
			default: BookingStatus.CONFIRMED,
		},

		/** Korean date: YYYY-MM-DD **/
		bookingDate: {
			type: String,
			required: true,
			match: /^\d{4}-\d{2}-\d{2}$/,
		},

		/** Korean hour: 18 means 18:00 - 19:00 **/
		bookingHour: {
			type: Number,
			required: true,
			min: 0,
			max: 23,
		},

		/** The same slot as exact moments, used for comparing with the current time **/
		bookingStartAt: {
			type: Date,
			required: true,
		},

		bookingEndAt: {
			type: Date,
			required: true,
		},

		/** Price at the moment of booking: later price changes do not affect it **/
		bookingPrice: {
			type: Number,
			required: true,
			min: 0,
		},

		fieldId: {
			type: Schema.Types.ObjectId,
			required: true,
			ref: 'Field',
		},

		/** Player **/
		memberId: {
			type: Schema.Types.ObjectId,
			required: true,
			ref: 'Member',
		},

		/** Field owner **/
		ownerId: {
			type: Schema.Types.ObjectId,
			required: true,
			ref: 'Member',
		},

		reminderSent: {
			type: Boolean,
			default: false,
		},

		cancelledAt: {
			type: Date,
		},

		cancelledBy: {
			type: Schema.Types.ObjectId,
			ref: 'Member',
		},
	},
	{ timestamps: true, collection: 'bookings' },
);

/** Only one CONFIRMED booking per slot: a cancelled slot becomes free again **/
BookingSchema.index(
	{ fieldId: 1, bookingStartAt: 1 },
	{ unique: true, partialFilterExpression: { bookingStatus: BookingStatus.CONFIRMED } },
);
BookingSchema.index({ memberId: 1, bookingStartAt: -1 });
BookingSchema.index({ ownerId: 1, bookingStartAt: -1 });
BookingSchema.index({ bookingStatus: 1, bookingEndAt: 1 });

export default BookingSchema;

import { Schema } from 'mongoose';
import { MatchStatus } from '../libs/enums/match.enum';

/** A booking whose owner is looking for more players **/
const MatchSchema = new Schema(
	{
		matchStatus: {
			type: String,
			enum: MatchStatus,
			default: MatchStatus.OPEN,
		},

		/** How many players are wanted in total, without the organizer **/
		matchNeeded: {
			type: Number,
			required: true,
			min: 1,
			max: 20,
		},

		/** Members who have joined, without the organizer **/
		matchPlayers: {
			type: [Schema.Types.ObjectId],
			default: [],
			ref: 'Member',
		},

		matchDesc: {
			type: String,
		},

		/** Copied from the booking: a booked time never changes **/
		matchDate: {
			type: String,
			required: true,
		},

		matchHour: {
			type: Number,
			required: true,
		},

		matchStartAt: {
			type: Date,
			required: true,
		},

		bookingId: {
			type: Schema.Types.ObjectId,
			required: true,
			ref: 'Booking',
		},

		fieldId: {
			type: Schema.Types.ObjectId,
			required: true,
			ref: 'Field',
		},

		/** Organizer **/
		memberId: {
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
	},
	{ timestamps: true, collection: 'matches' },
);

/** One open match for each booking **/
MatchSchema.index({ bookingId: 1 }, { unique: true, partialFilterExpression: { matchStatus: MatchStatus.OPEN } });
MatchSchema.index({ matchStatus: 1, matchStartAt: 1 });
MatchSchema.index({ fieldId: 1, matchStartAt: 1 });
MatchSchema.index({ memberId: 1, matchStartAt: -1 });
MatchSchema.index({ matchPlayers: 1, matchStartAt: -1 });

export default MatchSchema;

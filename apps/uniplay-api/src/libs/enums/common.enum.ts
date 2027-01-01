import { registerEnumType } from '@nestjs/graphql';

export enum Message {
	/** COMMON **/
	SOMETHING_WENT_WRONG = 'Something went wrong!',
	NO_DATA_FOUND = 'No data found!',
	CREATE_FAILED = 'Create failed!',
	UPDATE_FAILED = 'Update failed!',
	REMOVE_FAILED = 'Remove failed!',
	UPLOAD_FAILED = 'Upload failed!',
	BAD_REQUEST = 'Bad request!',
	TOO_MANY_REQUESTS = 'Too many requests, please try again in a minute!',
	QUERY_TOO_LARGE = 'This query is too large!',

	/** MEMBER & AUTH **/
	USED_NICK_OR_PHONE = 'This nickname or phone number is already in use!',
	NO_MEMBER_NICK = 'No member with that nickname!',
	BLOCKED_USER = 'You have been blocked, please contact the administrator!',
	WRONG_PASSWORD = 'Wrong password, please try again!',
	NOT_AUTHENTICATED = 'You are not authenticated, please login first!',
	TOKEN_NOT_EXIST = 'Bearer token is not provided!',
	ONLY_SPECIFIC_ROLES_ALLOWED = 'Allowed only for members with specific roles!',
	NOT_ALLOWED_REQUEST = 'You are not allowed to perform this request!',
	PROVIDE_ALLOWED_FORMAT = 'Please provide jpg, jpeg or png images!',

	/** FIELD & BOOKING **/
	INVALID_WORKING_HOURS = 'Closing hour must be later than opening hour!',
	FIELD_HAS_BOOKINGS = 'This field has upcoming bookings!',
	FIELD_NOT_APPROVED = 'This field is waiting for admin approval!',
	OWNER_NOT_ACTIVE = 'The owner of this field is not active!',
	FIELD_CLOSED = 'The field is closed at this time!',
	SLOT_IN_PAST = 'You can not book a past time!',
	SLOT_TOO_FAR = 'You can not book so far ahead!',
	SLOT_ALREADY_BOOKED = 'This time is already booked!',
	TOO_MANY_BOOKINGS = 'You have too many upcoming bookings!',
	BOOKING_NOT_ACTIVE = 'This booking is already cancelled or completed!',
	CANCEL_TOO_LATE = 'It is too late to cancel this booking!',

	/** MATCH **/
	MATCH_EXISTS = 'You are already looking for players for this booking!',
	MATCH_FULL = 'This match already has enough players!',
	ALREADY_JOINED = 'You are already in this match!',
	ALREADY_PLAYING = 'You already play in another match at this time!',

	/** REVIEW **/
	REVIEW_ONLY_AFTER_PLAY = 'You can review a field only after playing there!',
	ALREADY_REVIEWED = 'You have already reviewed this field!',
}

export enum Direction {
	ASC = 1,
	DESC = -1,
}
registerEnumType(Direction, {
	name: 'Direction',
});

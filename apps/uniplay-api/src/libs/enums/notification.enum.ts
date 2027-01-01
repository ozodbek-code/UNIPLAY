import { registerEnumType } from '@nestjs/graphql';

export enum NotificationType {
	LIKE = 'LIKE',
	REVIEW = 'REVIEW',
	BOOKING_CREATED = 'BOOKING_CREATED',
	BOOKING_CANCELLED = 'BOOKING_CANCELLED',
	BOOKING_REMINDER = 'BOOKING_REMINDER',
	FIELD_STATUS = 'FIELD_STATUS',
	MATCH_JOINED = 'MATCH_JOINED',
	MATCH_LEFT = 'MATCH_LEFT',
	MATCH_CANCELLED = 'MATCH_CANCELLED',
	MATCH_REMINDER = 'MATCH_REMINDER',
}
registerEnumType(NotificationType, {
	name: 'NotificationType',
});

export enum NotificationStatus {
	WAIT = 'WAIT',
	READ = 'READ',
}
registerEnumType(NotificationStatus, {
	name: 'NotificationStatus',
});

export enum NotificationGroup {
	MEMBER = 'MEMBER',
	FIELD = 'FIELD',
	BOOKING = 'BOOKING',
	MATCH = 'MATCH',
}
registerEnumType(NotificationGroup, {
	name: 'NotificationGroup',
});

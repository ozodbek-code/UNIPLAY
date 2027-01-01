import { registerEnumType } from '@nestjs/graphql';

export enum NotificationType {
	LIKE = 'LIKE',
	REVIEW = 'REVIEW',
	BOOKING_CREATED = 'BOOKING_CREATED',
	BOOKING_CANCELLED = 'BOOKING_CANCELLED',
	BOOKING_REMINDER = 'BOOKING_REMINDER',
	FIELD_STATUS = 'FIELD_STATUS',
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
}
registerEnumType(NotificationGroup, {
	name: 'NotificationGroup',
});

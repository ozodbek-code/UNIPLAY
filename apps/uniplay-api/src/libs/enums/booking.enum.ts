import { registerEnumType } from '@nestjs/graphql';

export enum BookingStatus {
	CONFIRMED = 'CONFIRMED',
	COMPLETED = 'COMPLETED',
	CANCELLED = 'CANCELLED',
}
registerEnumType(BookingStatus, {
	name: 'BookingStatus',
});

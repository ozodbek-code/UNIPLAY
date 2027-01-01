import { Field, InputType } from '@nestjs/graphql';
import { IsNotEmpty, IsOptional } from 'class-validator';
import type { ObjectId } from 'mongoose';
import { NotificationGroup, NotificationStatus, NotificationType } from '../../enums/notification.enum';
import { OrdinaryInquiry } from '../field/field.input';

/** Internal: built by services, never sent by the client **/
export interface NotificationInput {
	notificationType: NotificationType;
	notificationGroup: NotificationGroup;
	notificationTitle: string;
	notificationDesc?: string;
	authorId?: ObjectId;
	receiverId: ObjectId;
	fieldId?: ObjectId;
	bookingId?: ObjectId;
	matchId?: ObjectId;
}

@InputType()
export class NISearch {
	@IsOptional()
	@Field(() => NotificationStatus, { nullable: true })
	notificationStatus?: NotificationStatus;
}

@InputType()
export class NotificationsInquiry extends OrdinaryInquiry {
	@IsNotEmpty()
	@Field(() => NISearch)
	search: NISearch;
}

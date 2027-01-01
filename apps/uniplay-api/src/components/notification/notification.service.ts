import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, ObjectId } from 'mongoose';
import { lookupNotificationAuthor } from '../../libs/config';
import { Notification, Notifications } from '../../libs/dto/notification/notification';
import { NotificationInput, NotificationsInquiry } from '../../libs/dto/notification/notification.input';
import { NotificationStatus, NotificationType } from '../../libs/enums/notification.enum';
import { T } from '../../libs/types/common';

@Injectable()
export class NotificationService {
	constructor(@InjectModel('Notification') private readonly notificationModel: Model<Notification>) {}

	/** Never throws: a booking or a like must not fail because of its notification **/
	public async notify(input: NotificationInput): Promise<void> {
		const { notificationType, authorId, receiverId, fieldId } = input;
		if (String(authorId) === String(receiverId)) return;

		try {
			// Like, unlike, like again: the receiver is told only once
			if (notificationType === NotificationType.LIKE) {
				const search: T = { notificationType, authorId, receiverId, fieldId: fieldId ?? null };
				if (await this.notificationModel.exists(search).exec()) return;
			}
			await this.notificationModel.create(input);
		} catch (err) {
			console.log('Error, notify:', err);
		}
	}

	public async getNotifications(memberId: ObjectId, input: NotificationsInquiry): Promise<Notifications> {
		const { page, limit, search } = input;
		const match: T = { receiverId: memberId };
		if (search.notificationStatus) match.notificationStatus = search.notificationStatus;

		const result = await this.notificationModel
			.aggregate([
				{ $match: match },
				{ $sort: { createdAt: -1, _id: -1 } },
				{
					$facet: {
						list: [{ $skip: (page - 1) * limit }, { $limit: limit }, ...lookupNotificationAuthor],
						metaCounter: [{ $count: 'total' }],
					},
				},
			])
			.exec();
		return result[0];
	}

	public async readNotifications(memberId: ObjectId): Promise<number> {
		const result = await this.notificationModel
			.updateMany(
				{ receiverId: memberId, notificationStatus: NotificationStatus.WAIT },
				{ notificationStatus: NotificationStatus.READ },
			)
			.exec();
		return result.modifiedCount;
	}
}

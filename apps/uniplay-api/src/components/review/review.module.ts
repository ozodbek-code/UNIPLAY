import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import ReviewSchema from '../../schemas/Review.model';
import { AuthModule } from '../auth/auth.module';
import { BookingModule } from '../booking/booking.module';
import { FieldModule } from '../field/field.module';
import { MemberModule } from '../member/member.module';
import { NotificationModule } from '../notification/notification.module';
import { ReviewResolver } from './review.resolver';
import { ReviewService } from './review.service';

@Module({
	imports: [
		MongooseModule.forFeature([{ name: 'Review', schema: ReviewSchema }]),
		AuthModule,
		MemberModule,
		FieldModule,
		BookingModule,
		NotificationModule,
	],
	providers: [ReviewResolver, ReviewService],
})
export class ReviewModule {}

import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module';
import { BookingModule } from './booking/booking.module';
import { FieldModule } from './field/field.module';
import { LikeModule } from './like/like.module';
import { MatchModule } from './match/match.module';
import { MemberModule } from './member/member.module';
import { NotificationModule } from './notification/notification.module';
import { ReviewModule } from './review/review.module';
import { ViewModule } from './view/view.module';
import { WeatherModule } from './weather/weather.module';

@Module({
	imports: [
		AuthModule,
		MemberModule,
		FieldModule,
		BookingModule,
		MatchModule,
		ReviewModule,
		LikeModule,
		ViewModule,
		NotificationModule,
		WeatherModule,
	],
})
export class ComponentsModule {}

import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import BookingSchema from '../../schemas/Booking.model';
import MatchSchema from '../../schemas/Match.model';
import { AuthModule } from '../auth/auth.module';
import { NotificationModule } from '../notification/notification.module';
import { MatchResolver } from './match.resolver';
import { MatchService } from './match.service';

/** BookingModule and MemberModule import this module, so it must not import them back **/
@Module({
	imports: [
		MongooseModule.forFeature([
			{ name: 'Match', schema: MatchSchema },
			{ name: 'Booking', schema: BookingSchema },
		]),
		AuthModule,
		NotificationModule,
	],
	providers: [MatchResolver, MatchService],
	exports: [MatchService],
})
export class MatchModule {}

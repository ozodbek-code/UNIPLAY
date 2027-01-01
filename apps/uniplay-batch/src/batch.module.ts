import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { ScheduleModule } from '@nestjs/schedule';
import { DatabaseModule } from '../../uniplay-api/src/database/database.module';
import { validateEnv } from '../../uniplay-api/src/libs/config';
import BookingSchema from '../../uniplay-api/src/schemas/Booking.model';
import FieldSchema from '../../uniplay-api/src/schemas/Field.model';
import MatchSchema from '../../uniplay-api/src/schemas/Match.model';
import MemberSchema from '../../uniplay-api/src/schemas/Member.model';
import NotificationSchema from '../../uniplay-api/src/schemas/Notification.model';
import { BatchController } from './batch.controller';
import { BatchService } from './batch.service';

@Module({
	imports: [
		ConfigModule.forRoot({ validate: validateEnv }),
		DatabaseModule,
		ScheduleModule.forRoot(),
		MongooseModule.forFeature([
			{ name: 'Booking', schema: BookingSchema },
			{ name: 'Field', schema: FieldSchema },
			{ name: 'Match', schema: MatchSchema },
			{ name: 'Member', schema: MemberSchema },
			{ name: 'Notification', schema: NotificationSchema },
		]),
	],
	controllers: [BatchController],
	providers: [BatchService],
})
export class BatchModule {}

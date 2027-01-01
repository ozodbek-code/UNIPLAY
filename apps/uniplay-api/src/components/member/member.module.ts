import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import FieldSchema from '../../schemas/Field.model';
import MemberSchema from '../../schemas/Member.model';
import { AuthModule } from '../auth/auth.module';
import { BookingModule } from '../booking/booking.module';
import { LikeModule } from '../like/like.module';
import { MatchModule } from '../match/match.module';
import { NotificationModule } from '../notification/notification.module';
import { ViewModule } from '../view/view.module';
import { MemberResolver } from './member.resolver';
import { MemberService } from './member.service';

@Module({
	imports: [
		MongooseModule.forFeature([
			{ name: 'Member', schema: MemberSchema },
			{ name: 'Field', schema: FieldSchema },
		]),
		AuthModule,
		BookingModule,
		LikeModule,
		ViewModule,
		NotificationModule,
		MatchModule,
	],
	providers: [MemberResolver, MemberService],
	exports: [MemberService],
})
export class MemberModule {}

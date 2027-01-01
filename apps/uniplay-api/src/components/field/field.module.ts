import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import FieldSchema from '../../schemas/Field.model';
import { AuthModule } from '../auth/auth.module';
import { LikeModule } from '../like/like.module';
import { MemberModule } from '../member/member.module';
import { ViewModule } from '../view/view.module';
import { FieldResolver } from './field.resolver';
import { FieldService } from './field.service';

@Module({
	imports: [
		MongooseModule.forFeature([{ name: 'Field', schema: FieldSchema }]),
		AuthModule,
		MemberModule,
		LikeModule,
		ViewModule,
	],
	providers: [FieldResolver, FieldService],
	exports: [FieldService],
})
export class FieldModule {}

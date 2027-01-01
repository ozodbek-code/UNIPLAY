import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module';
import { LikeModule } from './like/like.module';
import { MemberModule } from './member/member.module';
import { ViewModule } from './view/view.module';

@Module({
	imports: [AuthModule, MemberModule, LikeModule, ViewModule],
})
export class ComponentsModule {}

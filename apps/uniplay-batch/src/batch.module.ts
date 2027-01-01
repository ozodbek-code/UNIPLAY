import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { DatabaseModule } from '../../uniplay-api/src/database/database.module';
import { validateEnv } from '../../uniplay-api/src/libs/config';
import { BatchController } from './batch.controller';
import { BatchService } from './batch.service';

@Module({
	imports: [ConfigModule.forRoot({ validate: validateEnv }), DatabaseModule, ScheduleModule.forRoot()],
	controllers: [BatchController],
	providers: [BatchService],
})
export class BatchModule {}

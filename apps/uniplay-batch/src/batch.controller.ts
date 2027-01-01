import { Controller, Get, Logger } from '@nestjs/common';
import { Timeout } from '@nestjs/schedule';
import { BatchService } from './batch.service';

@Controller()
export class BatchController {
	private readonly logger: Logger = new Logger('BatchController');

	constructor(private readonly batchService: BatchService) {}

	@Timeout(1000)
	public handleTimeout(): void {
		this.logger.debug('BATCH SERVER READY!');
	}

	@Get()
	public getHello(): string {
		return this.batchService.getHello();
	}
}

import { Controller, Get, Logger } from '@nestjs/common';
import { Cron, Timeout } from '@nestjs/schedule';
import { BatchService } from './batch.service';
import {
	BATCH_BOOKING_REMINDERS,
	BATCH_COMPLETE_BOOKINGS,
	BATCH_MATCH_REMINDERS,
	BATCH_TIME_ZONE,
	BATCH_TOP_RANKS,
} from './lib/config';

/** Cron format: second minute hour day month weekday **/
@Controller()
export class BatchController {
	private readonly logger: Logger = new Logger('BatchController');

	constructor(private readonly batchService: BatchService) {}

	@Timeout(1000)
	public handleTimeout(): void {
		this.logger.debug('BATCH SERVER READY!');
	}

	/** Every hour: bookings always end exactly on the hour **/
	@Cron('10 0 * * * *', { name: BATCH_COMPLETE_BOOKINGS, timeZone: BATCH_TIME_ZONE })
	public async completeBookings(): Promise<void> {
		await this.execute(BATCH_COMPLETE_BOOKINGS, () => this.batchService.completeBookings());
	}

	/** Every 10 minutes **/
	@Cron('0 */10 * * * *', { name: BATCH_BOOKING_REMINDERS, timeZone: BATCH_TIME_ZONE })
	public async sendBookingReminders(): Promise<void> {
		await this.execute(BATCH_BOOKING_REMINDERS, () => this.batchService.sendBookingReminders());
		await this.execute(BATCH_MATCH_REMINDERS, () => this.batchService.sendMatchReminders());
	}

	/** Every night at 04:00 in Korea **/
	@Cron('0 0 4 * * *', { name: BATCH_TOP_RANKS, timeZone: BATCH_TIME_ZONE })
	public async updateTopRanks(): Promise<void> {
		await this.execute(BATCH_TOP_RANKS, () => this.batchService.updateTopRanks());
	}

	@Get()
	public getHello(): string {
		return this.batchService.getHello();
	}

	/** A failed job is logged and tried again at its next time: the server keeps running **/
	private async execute(name: string, job: () => Promise<number>): Promise<void> {
		try {
			const count = await job();
			this.logger.log(`${name}: ${count} updated`);
		} catch (err) {
			this.logger.error(`${name} failed`, err instanceof Error ? err.stack : String(err));
		}
	}
}

import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { SkipThrottle } from '@nestjs/throttler';
import { Connection } from 'mongoose';

@Controller()
export class AppController {
	constructor(@InjectConnection() private readonly connection: Connection) {}

	/** Docker and monitoring services check here that the server and its database are alive **/
	@SkipThrottle()
	@Get('health')
	public getHealth(): { status: string } {
		if (this.connection.readyState !== 1) throw new ServiceUnavailableException('Database is not connected');
		return { status: 'ok' };
	}
}

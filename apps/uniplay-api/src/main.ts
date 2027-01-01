import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import graphqlUploadExpress from 'graphql-upload/graphqlUploadExpress.mjs';
import * as express from 'express';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { allowedOrigins, isProduction } from './libs/config';
import { LoggingInterceptor } from './libs/interceptor/Logging.interceptor';

async function bootstrap() {
	const app = await NestFactory.create<NestExpressApplication>(AppModule);
	app.enableShutdownHooks();
	app.useGlobalPipes(new ValidationPipe());
	app.useGlobalInterceptors(new LoggingInterceptor());

	// Behind nginx the real client address comes from its header: request limits depend on it
	if (isProduction()) app.set('trust proxy', 1);

	app.use(
		helmet({
			// GraphiQL, which works only in development, loads scripts from a CDN
			contentSecurityPolicy: isProduction(),
			// the website shows uploaded images from another domain
			crossOriginResourcePolicy: { policy: 'cross-origin' },
		}),
	);
	app.enableCors({ origin: isProduction() ? allowedOrigins() : true, credentials: true });

	app.use(graphqlUploadExpress({ maxFileSize: 15000000, maxFiles: 10 }));
	// Every image has a unique name, so browsers can keep it for a long time
	app.use('/uploads', express.static('./uploads', { index: false, maxAge: '30d', immutable: true }));

	await app.listen(process.env.PORT_API ?? 4001);
}
void bootstrap();

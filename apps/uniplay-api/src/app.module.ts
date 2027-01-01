import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloDriver, ApolloDriverConfig } from '@nestjs/apollo';
import { ThrottlerModule } from '@nestjs/throttler';
import { AppController } from './app.controller';
import { AppResolver } from './app.resolver';
import { ComponentsModule } from './components/components.module';
import { DatabaseModule } from './database/database.module';
import { isProduction, validateEnv } from './libs/config';
import { Message } from './libs/enums/common.enum';
import { limitRootFields, maxQueryTokens, RequestLimitGuard, throttlerOptions } from './libs/security';
import { T } from './libs/types/common';

@Module({
	imports: [
		ConfigModule.forRoot({ validate: validateEnv }),
		ThrottlerModule.forRoot(throttlerOptions),
		GraphQLModule.forRootAsync<ApolloDriverConfig>({
			driver: ApolloDriver,
			useFactory: () => ({
				playground: false,
				graphiql: !isProduction(),
				introspection: !isProduction(),
				hideSchemaDetailsFromClientErrors: isProduction(),
				autoSchemaFile: true,
				parseOptions: { maxTokens: maxQueryTokens },
				validationRules: [limitRootFields],
				formatError: (error: T) => {
					const code = error?.extensions?.code;
					const originalError = error?.extensions?.originalError;
					const original = typeof originalError === 'string' ? originalError : originalError?.message;
					console.log('GRAPHQL GLOBAL ERROR:', { code, message: original || error?.message });

					// Unexpected errors can describe the database or the code: visitors must not see that
					const isUnexpected = code === 'INTERNAL_SERVER_ERROR' && !original;
					const message = isUnexpected && isProduction() ? Message.SOMETHING_WENT_WRONG : error?.message;
					return { code, message: original || message };
				},
			}),
		}),
		ComponentsModule,
		DatabaseModule,
	],
	controllers: [AppController],
	providers: [AppResolver, { provide: APP_GUARD, useClass: RequestLimitGuard }],
})
export class AppModule {}

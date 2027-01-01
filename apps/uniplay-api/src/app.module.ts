import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloDriver } from '@nestjs/apollo';
import { AppResolver } from './app.resolver';
import { ComponentsModule } from './components/components.module';
import { DatabaseModule } from './database/database.module';
import { validateEnv } from './libs/config';
import { T } from './libs/types/common';

@Module({
	imports: [
		ConfigModule.forRoot({ validate: validateEnv }),
		GraphQLModule.forRoot({
			driver: ApolloDriver,
			playground: false,
			graphiql: process.env.NODE_ENV !== 'production',
			autoSchemaFile: true,
			formatError: (error: T) => {
				const graphQLFormattedError = {
					code: error?.extensions?.code,
					message: error?.extensions?.originalError?.message || error?.message,
				};
				console.log('GRAPHQL GLOBAL ERROR:', graphQLFormattedError);
				return graphQLFormattedError;
			},
		}),
		ComponentsModule,
		DatabaseModule,
	],
	providers: [AppResolver],
})
export class AppModule {}

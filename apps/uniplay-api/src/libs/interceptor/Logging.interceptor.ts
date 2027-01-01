import { CallHandler, ExecutionContext, Injectable, Logger, NestInterceptor } from '@nestjs/common';
import { GqlContextType, GqlExecutionContext } from '@nestjs/graphql';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
	private readonly logger: Logger = new Logger();

	public intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
		if (context.getType<GqlContextType>() !== 'graphql') return next.handle();

		const recordTime = Date.now();

		// Only the operation name is logged: variables can contain passwords
		const info = GqlExecutionContext.create(context).getInfo();
		const operation = `${info.parentType.name}: ${info.fieldName}`;
		this.logger.log(operation, 'REQUEST');

		return next.handle().pipe(
			tap(() => {
				this.logger.log(`${operation} - ${Date.now() - recordTime}ms`, 'RESPONSE');
			}),
		);
	}
}

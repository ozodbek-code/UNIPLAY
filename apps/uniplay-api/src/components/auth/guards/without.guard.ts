import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';
import { AuthService } from '../auth.service';

/** Open for everyone: authMember is null for guests **/
@Injectable()
export class WithoutGuard implements CanActivate {
	constructor(private readonly authService: AuthService) {}

	public async canActivate(context: ExecutionContext): Promise<boolean> {
		const request = GqlExecutionContext.create(context).getContext().req;
		try {
			request.authMember = await this.authService.authenticate(request);
		} catch (err) {
			request.authMember = null;
		}
		return true;
	}
}

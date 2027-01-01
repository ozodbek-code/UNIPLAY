import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { GqlExecutionContext } from '@nestjs/graphql';
import { Message } from '../../../libs/enums/common.enum';
import { MemberType } from '../../../libs/enums/member.enum';
import { AuthService } from '../auth.service';

/** Only members whose type is listed in @Roles() **/
@Injectable()
export class RolesGuard implements CanActivate {
	constructor(
		private readonly reflector: Reflector,
		private readonly authService: AuthService,
	) {}

	public async canActivate(context: ExecutionContext): Promise<boolean> {
		const roles = this.reflector.get<MemberType[]>('roles', context.getHandler()) ?? [];
		const request = GqlExecutionContext.create(context).getContext().req;

		const authMember = await this.authService.authenticate(request);
		if (!roles.includes(authMember.memberType)) throw new ForbiddenException(Message.ONLY_SPECIFIC_ROLES_ALLOWED);

		request.authMember = authMember;
		return true;
	}
}

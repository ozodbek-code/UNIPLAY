import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';

/** request.authMember is set only by the guards: the client can not send it **/
export const AuthMember = createParamDecorator((data: string, context: ExecutionContext) => {
	const member = GqlExecutionContext.create(context).getContext().req.authMember;
	if (!member) return null;
	return data ? member[data] : member;
});

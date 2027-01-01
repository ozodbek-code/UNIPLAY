import { ExecutionContext, Injectable } from '@nestjs/common';
import { GqlContextType, GqlExecutionContext } from '@nestjs/graphql';
import { ThrottlerGuard, ThrottlerModuleOptions } from '@nestjs/throttler';
import { ASTVisitor, GraphQLError, SelectionSetNode, ValidationContext } from 'graphql';
import { Message } from './enums/common.enum';

const MINUTE = 60 * 1000;

/** REQUEST LIMITS: counted per IP address and separately for every API **/
export const throttlerOptions: ThrottlerModuleOptions = {
	throttlers: [{ ttl: MINUTE, limit: 120 }],
	errorMessage: Message.TOO_MANY_REQUESTS,
};

/** For login and signup: guessing passwords becomes useless **/
export const strictLimit = { default: { ttl: MINUTE, limit: 10 } };

/** For image uploads, which are heavy **/
export const uploadLimit = { default: { ttl: MINUTE, limit: 20 } };

@Injectable()
export class RequestLimitGuard extends ThrottlerGuard {
	protected getRequestResponse(context: ExecutionContext) {
		if (context.getType<GqlContextType>() !== 'graphql') return super.getRequestResponse(context);
		const { req } = GqlExecutionContext.create(context).getContext();
		return { req, res: req.res };
	}
}

/** GRAPHQL LIMITS **/
export const maxQueryTokens = 2000;
export const maxRootFields = 10;

/** One request can not call the API hundreds of times through aliases: { a: login(...) b: login(...) ... } **/
export const limitRootFields = (context: ValidationContext): ASTVisitor => {
	const countFields = (selectionSet: SelectionSetNode, visited: string[] = []): number => {
		let count = 0;
		for (const selection of selectionSet.selections) {
			if (selection.kind === 'Field') count++;
			else if (selection.kind === 'InlineFragment') count += countFields(selection.selectionSet, visited);
			else if (!visited.includes(selection.name.value)) {
				const fragment = context.getFragment(selection.name.value);
				if (fragment) count += countFields(fragment.selectionSet, [...visited, selection.name.value]);
			}
			if (count > maxRootFields) break;
		}
		return count;
	};

	return {
		OperationDefinition(node) {
			if (countFields(node.selectionSet) > maxRootFields) {
				context.reportError(new GraphQLError(Message.QUERY_TOO_LARGE, { nodes: node }));
			}
		},
	};
};

import { registerEnumType } from '@nestjs/graphql';

export enum MatchStatus {
	OPEN = 'OPEN',
	CANCELLED = 'CANCELLED',
}
registerEnumType(MatchStatus, {
	name: 'MatchStatus',
});

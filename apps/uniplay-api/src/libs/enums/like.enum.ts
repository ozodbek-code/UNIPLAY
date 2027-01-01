import { registerEnumType } from '@nestjs/graphql';

export enum LikeGroup {
	MEMBER = 'MEMBER',
	FIELD = 'FIELD',
}
registerEnumType(LikeGroup, {
	name: 'LikeGroup',
});

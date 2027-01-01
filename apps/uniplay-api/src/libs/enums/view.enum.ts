import { registerEnumType } from '@nestjs/graphql';

export enum ViewGroup {
	MEMBER = 'MEMBER',
	FIELD = 'FIELD',
}
registerEnumType(ViewGroup, {
	name: 'ViewGroup',
});

import { registerEnumType } from '@nestjs/graphql';

export enum FieldType {
	FOOTBALL = 'FOOTBALL',
	TENNIS = 'TENNIS',
	BASKETBALL = 'BASKETBALL',
}
registerEnumType(FieldType, {
	name: 'FieldType',
});

/** PENDING: waiting for admin approval, CLOSED: temporarily closed by its owner **/
export enum FieldStatus {
	PENDING = 'PENDING',
	ACTIVE = 'ACTIVE',
	CLOSED = 'CLOSED',
	DELETE = 'DELETE',
}
registerEnumType(FieldStatus, {
	name: 'FieldStatus',
});

export enum FieldLocation {
	SEOUL = 'SEOUL',
	BUSAN = 'BUSAN',
	INCHEON = 'INCHEON',
	DAEGU = 'DAEGU',
	GYEONGJU = 'GYEONGJU',
	GWANGJU = 'GWANGJU',
	CHONJU = 'CHONJU',
	DAEJON = 'DAEJON',
	JEJU = 'JEJU',
}
registerEnumType(FieldLocation, {
	name: 'FieldLocation',
});

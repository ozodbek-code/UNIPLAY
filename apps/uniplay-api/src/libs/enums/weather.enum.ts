import { registerEnumType } from '@nestjs/graphql';

export enum WeatherType {
	CLEAR = 'CLEAR',
	CLOUDY = 'CLOUDY',
	RAIN = 'RAIN',
	SNOW = 'SNOW',
}
registerEnumType(WeatherType, {
	name: 'WeatherType',
});

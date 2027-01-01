import { Field, Int, ObjectType } from '@nestjs/graphql';
import { FieldLocation } from '../../enums/field.enum';
import { WeatherType } from '../../enums/weather.enum';

@ObjectType()
export class WeatherHour {
	/** Korean hour **/
	@Field(() => Int)
	hour: number;

	@Field(() => WeatherType)
	weatherType: WeatherType;

	/** Celsius **/
	@Field(() => Int)
	temperature: number;
}

@ObjectType()
export class Weather {
	@Field(() => FieldLocation)
	fieldLocation: FieldLocation;

	@Field(() => String)
	weatherDate: string;

	/** Empty when there is no forecast for this day yet **/
	@Field(() => [WeatherHour])
	hours: WeatherHour[];
}

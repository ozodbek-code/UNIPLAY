import { Field, InputType } from '@nestjs/graphql';
import { IsISO8601, IsNotEmpty, Matches } from 'class-validator';
import { dateFormat } from '../../config';
import { FieldLocation } from '../../enums/field.enum';

@InputType()
export class WeatherInquiry {
	@IsNotEmpty()
	@Field(() => FieldLocation)
	fieldLocation: FieldLocation;

	/** Korean date: YYYY-MM-DD **/
	@Matches(dateFormat)
	@IsISO8601({ strict: true })
	@Field(() => String)
	weatherDate: string;
}

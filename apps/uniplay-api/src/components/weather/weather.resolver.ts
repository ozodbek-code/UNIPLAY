import { Args, Query, Resolver } from '@nestjs/graphql';
import { Weather } from '../../libs/dto/weather/weather';
import { WeatherInquiry } from '../../libs/dto/weather/weather.input';
import { WeatherService } from './weather.service';

@Resolver()
export class WeatherResolver {
	constructor(private readonly weatherService: WeatherService) {}

	@Query(() => Weather)
	public async getWeather(@Args('input') input: WeatherInquiry): Promise<Weather> {
		return await this.weatherService.getWeather(input);
	}
}

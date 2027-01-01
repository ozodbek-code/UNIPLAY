import { Injectable, Logger } from '@nestjs/common';
import { Weather, WeatherHour } from '../../libs/dto/weather/weather';
import { WeatherInquiry } from '../../libs/dto/weather/weather.input';
import { FieldLocation } from '../../libs/enums/field.enum';
import { WeatherType } from '../../libs/enums/weather.enum';
import { T } from '../../libs/types/common';

const MINUTE = 60 * 1000;
const FRESH_TIME = 60 * MINUTE; // a forecast is asked again after an hour
const RETRY_TIME = 5 * MINUTE; // after a failure the service is left alone for a while
const STALE_TIME = 12 * 60 * MINUTE; // an old forecast is better than nothing, but not forever

const COORDINATES: Record<FieldLocation, [number, number]> = {
	[FieldLocation.SEOUL]: [37.5665, 126.978],
	[FieldLocation.BUSAN]: [35.1796, 129.0756],
	[FieldLocation.INCHEON]: [37.4563, 126.7052],
	[FieldLocation.DAEGU]: [35.8714, 128.6014],
	[FieldLocation.GYEONGJU]: [35.8562, 129.2247],
	[FieldLocation.GWANGJU]: [35.1595, 126.8526],
	[FieldLocation.CHONJU]: [35.8242, 127.148],
	[FieldLocation.DAEJON]: [36.3504, 127.3845],
	[FieldLocation.JEJU]: [33.4996, 126.5312],
};

/** Hours of each day: "2027-01-05" -> 24 hours **/
type Forecast = Map<string, WeatherHour[]>;

interface CachedForecast {
	days: Forecast;
	savedAt: number;
	nextTryAt: number;
}

@Injectable()
export class WeatherService {
	private readonly logger: Logger = new Logger('WeatherService');
	private readonly cache = new Map<FieldLocation, CachedForecast>();
	private readonly loading = new Map<FieldLocation, Promise<void>>();

	public async getWeather(input: WeatherInquiry): Promise<Weather> {
		const { fieldLocation, weatherDate } = input;
		await this.refresh(fieldLocation);

		const cached = this.cache.get(fieldLocation);
		const isUsable = !!cached && Date.now() - cached.savedAt < STALE_TIME;
		return { fieldLocation, weatherDate, hours: isUsable ? (cached.days.get(weatherDate) ?? []) : [] };
	}

	/** Visitors who come at the same moment share one request to the weather service **/
	private async refresh(location: FieldLocation): Promise<void> {
		const cached = this.cache.get(location);
		if (cached && Date.now() < cached.nextTryAt) return;

		if (!this.loading.has(location)) {
			const request = this.load(location).finally(() => this.loading.delete(location));
			this.loading.set(location, request);
		}
		await this.loading.get(location);
	}

	/** Never throws: the website works without the weather too **/
	private async load(location: FieldLocation): Promise<void> {
		try {
			const days = await this.requestForecast(location);
			this.cache.set(location, { days, savedAt: Date.now(), nextTryAt: Date.now() + FRESH_TIME });
		} catch (err) {
			this.logger.warn(`${location} forecast failed: ${err instanceof Error ? err.message : String(err)}`);
			const old = this.cache.get(location) ?? { days: new Map(), savedAt: 0 };
			this.cache.set(location, { ...old, nextTryAt: Date.now() + RETRY_TIME });
		}
	}

	/** Open-Meteo: https://open-meteo.com/en/docs **/
	private async requestForecast(location: FieldLocation): Promise<Forecast> {
		const [latitude, longitude] = COORDINATES[location];
		const url = new URL(process.env.WEATHER_URL || 'https://api.open-meteo.com/v1/forecast');
		url.searchParams.set('latitude', String(latitude));
		url.searchParams.set('longitude', String(longitude));
		url.searchParams.set('hourly', 'temperature_2m,weather_code');
		url.searchParams.set('timezone', 'Asia/Seoul');
		url.searchParams.set('forecast_days', '16');
		if (process.env.WEATHER_KEY) url.searchParams.set('apikey', process.env.WEATHER_KEY);

		const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
		if (!response.ok) throw new Error(`status ${response.status}`);

		const { hourly } = (await response.json()) as T;
		const days: Forecast = new Map();
		hourly.time.forEach((time: string, i: number) => {
			const temperature = hourly.temperature_2m[i];
			const code = hourly.weather_code[i];
			if (typeof temperature !== 'number' || typeof code !== 'number') return;

			// time looks like 2027-01-05T18:00
			const date = time.slice(0, 10);
			const hour: WeatherHour = {
				hour: Number(time.slice(11, 13)),
				weatherType: this.shapeWeatherType(code),
				temperature: Math.round(temperature) || 0,
			};
			days.set(date, [...(days.get(date) ?? []), hour]);
		});
		return days;
	}

	/** WMO weather codes **/
	private shapeWeatherType(code: number): WeatherType {
		if (code <= 1) return WeatherType.CLEAR;
		if (code <= 48) return WeatherType.CLOUDY;
		if ((code >= 71 && code <= 77) || code === 85 || code === 86) return WeatherType.SNOW;
		return WeatherType.RAIN;
	}
}

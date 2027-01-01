const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

/** Korea is always UTC+9: there is no daylight saving time **/
const KOREA_OFFSET = 9 * HOUR;

/** The exact moment of a Korean hour: ("2027-02-01", 18) -> 18:00 in Seoul **/
export const shapeKoreanTime = (date: string, hour: number): Date => {
	return new Date(new Date(`${date}T00:00:00+09:00`).getTime() + hour * HOUR);
};

/** Today in Korea as YYYY-MM-DD, or the date after the given number of days **/
export const getKoreanDate = (daysLater: number = 0): string => {
	return new Date(Date.now() + KOREA_OFFSET + daysLater * DAY).toISOString().slice(0, 10);
};

export const addHours = (date: Date, hours: number): Date => new Date(date.getTime() + hours * HOUR);

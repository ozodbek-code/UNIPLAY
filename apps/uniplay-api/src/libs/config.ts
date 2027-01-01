import { T } from './types/common';

/** ENVIRONMENT: the server does not start when a required variable is missing **/
export const validateEnv = (env: T): T => {
	const mongoKey = env.NODE_ENV === 'production' ? 'MONGO_PROD' : 'MONGO_DEV';
	const missing = [mongoKey, 'SECRET_TOKEN'].filter((key) => !env[key]);
	if (missing.length) throw new Error(`Missing environment variables: ${missing.join(', ')}`);
	return env;
};

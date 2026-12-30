import { drizzle } from 'drizzle-orm/neon-http';
import { neon } from '@neondatabase/serverless';
import * as schema from './schema';

let cachedDb: ReturnType<typeof drizzle<typeof schema>> | null = null;

export function getDb() {
	if (cachedDb) return cachedDb;

	const url = process.env.DATABASE_URL;
	if (!url) {
		throw new Error('DATABASE_URL is not configured in the server environment.');
	}

	const client = neon(url);
	cachedDb = drizzle(client, { schema });
	return cachedDb;
}

export type AppDatabase = ReturnType<typeof getDb>;
export * from './schema';

import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'drizzle-kit';

const sharedEnvPath = resolve(process.cwd(), '../.env');
if (existsSync(sharedEnvPath) && typeof process.loadEnvFile === 'function') {
	process.loadEnvFile(sharedEnvPath);
}

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set');

export default defineConfig({
	schema: './src/lib/server/db/schema.ts',
	dialect: 'postgresql',
	dbCredentials: { url: process.env.DATABASE_URL },
	verbose: true,
	strict: true
});

import 'dotenv/config';
import { defineConfig } from 'drizzle-kit';

// Tables live in their own Postgres schema ("json_tools") so they never touch the main app's tables.
export default defineConfig({
    dialect: 'postgresql',
    schema: './src/server/db/schema.ts',
    out: './drizzle',
    schemaFilter: ['json_tools'],
    dbCredentials: { url: process.env.DATABASE_URL ?? '' },
    strict: true,
    verbose: true,
});

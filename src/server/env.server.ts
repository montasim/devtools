import { z } from 'zod';

/**
 * Server-only environment, validated once at startup. The values come from Infisical
 * (`infisical run` in the dev and db scripts; the host's environment in production).
 * The `.server.ts` suffix keeps this module out of client bundles.
 */
const schema = z.object({
    DATABASE_URL: z.string().url(),
    RESEND_API_KEY: z.string().min(1),
    FROM_EMAIL: z.string().min(3),
    BASE_URL: z.string().url().default('http://localhost:3100'),
});

export const env = schema.parse(process.env);

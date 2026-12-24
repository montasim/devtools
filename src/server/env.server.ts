import { z } from 'zod';

import { SITE } from '@/lib/site';

const schema = z.object({
    DATABASE_URL: z.string().url(),
    RESEND_API_KEY: z.string().min(1).optional(),
    FROM_EMAIL: z.string().min(3).optional(),
    MAIL_FILE: z.string().min(1).optional(),
    BASE_URL: z.string().url().default(SITE),
});

let checked: z.infer<typeof schema> | undefined;

export function env() {
    checked ??= schema.parse(process.env);
    return checked;
}

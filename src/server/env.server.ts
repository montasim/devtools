import { z } from 'zod';

const schema = z.object({
    DATABASE_URL: z.string().url(),
    BASE_URL: z.string().url().default('http://localhost:3300'),
});

let checked: z.infer<typeof schema> | undefined;

export function env() {
    checked ??= schema.parse(process.env);
    return checked;
}

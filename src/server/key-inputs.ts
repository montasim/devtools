import { z } from 'zod';

export const requestKeyInput = z.object({
    name: z.string().trim().min(1, 'Name the key.').max(60, 'Keep the name under 60 characters.'),
    email: z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address.').max(254)),
});

export const confirmKeyInput = z.string().regex(/^[\w-]{20,64}$/, 'This link isn’t complete.');

export const revokeKeyInput = z.string().regex(/^dtk_[\w-]{8,100}$/, 'A key starts with dtk_.');

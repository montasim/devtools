import { randomBytes } from 'node:crypto';

import { and, eq, gt, isNotNull, isNull } from 'drizzle-orm';

import { forgetKey, KEY_PREFIX, sha256 } from '@/server/api.server';
import { db } from '@/server/db/client.server';
import { apiKeys } from '@/server/db/schema';
import { env } from '@/server/env.server';
import { keyEmail } from '@/server/key-email';
import { sendMail } from '@/server/mail.server';

const CONFIRM_MINUTES = 30;
const KEYS_PER_EMAIL = 5;

export async function requestKey(name: string, email: string) {
    const held = await db().$count(
        apiKeys,
        and(eq(apiKeys.email, email), isNotNull(apiKeys.keyHash), isNull(apiKeys.revokedAt)),
    );
    if (held >= KEYS_PER_EMAIL) return;
    const token = randomBytes(24).toString('base64url');
    await db()
        .insert(apiKeys)
        .values({
            id: randomBytes(9).toString('base64url'),
            name,
            email,
            confirmTokenHash: sha256(token),
            confirmExpiresAt: new Date(Date.now() + CONFIRM_MINUTES * 60_000),
        });
    const url = `${new URL(env().BASE_URL).origin}/settings/keys#confirm=${token}`;
    try {
        await sendMail({ to: email, ...keyEmail({ url, name, minutes: CONFIRM_MINUTES }) });
    } catch (error) {
        console.error(error);
        throw new Error('The email couldn’t be sent. Try again in a few minutes.');
    }
}

export async function confirmKey(token: string) {
    const key = KEY_PREFIX + randomBytes(24).toString('base64url');
    const [row] = await db()
        .update(apiKeys)
        .set({
            keyHash: sha256(key),
            keyPrefix: key.slice(0, KEY_PREFIX.length + 4),
            confirmTokenHash: null,
        })
        .where(
            and(
                eq(apiKeys.confirmTokenHash, sha256(token)),
                gt(apiKeys.confirmExpiresAt, new Date()),
                isNull(apiKeys.keyHash),
            ),
        )
        .returning({ name: apiKeys.name });
    return row ? { key, name: row.name } : null;
}

export async function revokeKey(key: string) {
    const rows = await db()
        .update(apiKeys)
        .set({ revokedAt: new Date() })
        .where(and(eq(apiKeys.keyHash, sha256(key)), isNull(apiKeys.revokedAt)))
        .returning({ id: apiKeys.id });
    forgetKey(key);
    return rows.length > 0;
}

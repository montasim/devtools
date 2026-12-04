import { createHash, randomBytes } from 'node:crypto';

import { and, count, eq, gt, isNotNull, isNull, sql } from 'drizzle-orm';

import { db } from './db/client.server';
import { apiKeys } from './db/schema';
import { sendMail } from './email/mailer.server';
import { renderApiKeyEmail } from './email/api-key-email';
import { env } from './env.server';

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

/** Keys look like dtk_<32 url-safe characters>; the prefix tells them apart from other secrets. */
const KEY_PREFIX = 'dtk_';
const CONFIRM_MINUTES = 30;
/** Live keys one email address may hold. */
const MAX_KEYS_PER_EMAIL = 5;

/**
 * Ask for a key: stores the request and emails a one-time link (the key itself never goes in email).
 * Says nothing about whether the address already has keys, so it can't be used to probe addresses.
 */
export async function requestApiKey(name: string, email: string): Promise<void> {
    const [{ live }] = await db
        .select({ live: count() })
        .from(apiKeys)
        .where(
            and(eq(apiKeys.email, email), isNotNull(apiKeys.keyHash), isNull(apiKeys.revokedAt)),
        );
    if (live >= MAX_KEYS_PER_EMAIL) return;

    const token = randomBytes(24).toString('base64url');
    await db.insert(apiKeys).values({
        id: randomBytes(9).toString('base64url'),
        name,
        email,
        confirmTokenHash: sha256(token),
        confirmExpiresAt: new Date(Date.now() + CONFIRM_MINUTES * 60_000),
    });
    // The token rides in the fragment: browsers never send it to a server, so it stays out of logs
    const origin = env.BASE_URL.replace(/\/+$/, '');
    const mail = renderApiKeyEmail({
        origin,
        url: `${origin}/api-keys#confirm=${token}`,
        name,
        minutes: CONFIRM_MINUTES,
    });
    await sendMail({ to: email, ...mail });
}

/** Open the email link: makes the key and returns it, once. Null when the link is used or expired. */
export async function confirmApiKey(
    token: string,
): Promise<{ key: string; name: string; prefix: string } | null> {
    const key = KEY_PREFIX + randomBytes(24).toString('base64url');
    const prefix = key.slice(0, KEY_PREFIX.length + 4);
    const [row] = await db
        .update(apiKeys)
        .set({ keyHash: sha256(key), keyPrefix: prefix, confirmTokenHash: null })
        .where(
            and(
                eq(apiKeys.confirmTokenHash, sha256(token)),
                gt(apiKeys.confirmExpiresAt, new Date()),
                isNull(apiKeys.keyHash),
            ),
        )
        .returning({ name: apiKeys.name });
    return row ? { key, name: row.name, prefix } : null;
}

export interface KeyOwner {
    id: string;
    name: string;
}

// Checked keys are remembered briefly so each call doesn't hit the database; a revoke made on
// another server instance takes effect within this window.
const CACHE_MS = 60_000;
const cache = new Map<string, { owner: KeyOwner | null; until: number }>();

/** The key in `Authorization: Bearer …` or `X-API-Key`, or null. */
export function keyFrom(request: Request): string | null {
    const bearer = request.headers.get('authorization')?.match(/^Bearer\s+(\S+)$/i)?.[1];
    const key = bearer ?? request.headers.get('x-api-key')?.trim();
    return key?.startsWith(KEY_PREFIX) ? key : null;
}

/** Who a key belongs to, or null if it's unknown or revoked. Counts the call. */
export async function checkApiKey(key: string): Promise<KeyOwner | null> {
    const hash = sha256(key);
    const now = Date.now();
    const hit = cache.get(hash);
    let owner: KeyOwner | null;
    if (hit && hit.until > now) owner = hit.owner;
    else {
        const [row] = await db
            .select({ id: apiKeys.id, name: apiKeys.name })
            .from(apiKeys)
            .where(and(eq(apiKeys.keyHash, hash), isNull(apiKeys.revokedAt)));
        owner = row ?? null;
        cache.set(hash, { owner, until: now + CACHE_MS });
        if (cache.size > 10_000) cache.clear();
    }
    if (owner)
        void db
            .update(apiKeys)
            .set({ requests: sql`${apiKeys.requests} + 1`, lastUsedAt: new Date() })
            .where(eq(apiKeys.id, owner.id))
            .catch(() => {});
    return owner;
}

/** Revoke the key that is sent. False when it was unknown or already revoked. */
export async function revokeApiKey(key: string): Promise<boolean> {
    const hash = sha256(key);
    const rows = await db
        .update(apiKeys)
        .set({ revokedAt: new Date() })
        .where(and(eq(apiKeys.keyHash, hash), isNull(apiKeys.revokedAt)))
        .returning({ id: apiKeys.id });
    cache.delete(hash);
    return rows.length > 0;
}

/** What the Library's API tab shows for a key; doesn't count as a call. Null when unknown. */
export async function keyDetails(key: string) {
    const [row] = await db
        .select({
            name: apiKeys.name,
            prefix: apiKeys.keyPrefix,
            requests: apiKeys.requests,
            lastUsedAt: apiKeys.lastUsedAt,
            createdAt: apiKeys.createdAt,
            revokedAt: apiKeys.revokedAt,
        })
        .from(apiKeys)
        .where(eq(apiKeys.keyHash, sha256(key)));
    return row ?? null;
}

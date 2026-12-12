import { createHash, randomBytes, randomInt, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

import { eq, inArray, sql } from 'drizzle-orm';

import { isToolId } from '@/features/json/tasks/registry';
import { db } from '@/server/db/client.server';
import { type SharedLink, sharedLinks } from '@/server/db/schema';

const scryptAsync = promisify(scrypt) as (
    pw: string,
    salt: Buffer,
    keylen: number,
) => Promise<Buffer>;
const ALPHABET = 'abcdefghijkmnopqrstuvwxyz23456789'; // no look-alikes (l, 1, 0, o)

export const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');
export const newOwnerToken = () => randomBytes(24).toString('base64url');
const randomCode = () =>
    Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
/** A share code: never one that spells a tool (/markdown is that tool's old address). */
const newCode = (): string => {
    const code = randomCode();
    return isToolId(code) ? newCode() : code;
};

export async function hashPassword(password: string): Promise<string> {
    const salt = randomBytes(16);
    const hash = await scryptAsync(password, salt, 32);
    return `${salt.toString('hex')}:${hash.toString('hex')}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
    const [saltHex, hashHex] = stored.split(':');
    if (!saltHex || !hashHex) return false;
    const hash = await scryptAsync(password, Buffer.from(saltHex, 'hex'), 32);
    const expected = Buffer.from(hashHex, 'hex');
    return expected.length === hash.length && timingSafeEqual(expected, hash);
}

/** Insert with a fresh short code (retries on the rare collision). */
export async function insertLink(
    values: Omit<typeof sharedLinks.$inferInsert, 'code'>,
): Promise<SharedLink> {
    for (let attempt = 0; attempt < 5; attempt++) {
        const [row] = await db
            .insert(sharedLinks)
            .values({ ...values, code: newCode() })
            .onConflictDoNothing()
            .returning();
        if (row) return row;
    }
    throw new Error('Could not create a link right now — please try again.');
}

export const findLink = async (code: string) =>
    (await db.select().from(sharedLinks).where(eq(sharedLinks.code, code)).limit(1))[0];
export const countView = (code: string) =>
    db
        .update(sharedLinks)
        .set({
            views: sql`${sharedLinks.views} + 1`,
            // Today's count, plus one (days older than two weeks are dropped as it goes)
            dailyViews: sql`(select coalesce(jsonb_object_agg(key, value), '{}'::jsonb) from jsonb_each(${sharedLinks.dailyViews}) where key >= to_char(now() at time zone 'utc' - interval '14 days', 'YYYY-MM-DD')) || jsonb_build_object(to_char(now() at time zone 'utc', 'YYYY-MM-DD'), coalesce((${sharedLinks.dailyViews} ->> to_char(now() at time zone 'utc', 'YYYY-MM-DD'))::int, 0) + 1)`,
        })
        .where(eq(sharedLinks.code, code));
export const revokeLink = (code: string) =>
    db.update(sharedLinks).set({ revoked: true }).where(eq(sharedLinks.code, code));
export const findLinks = (codes: string[]) =>
    db
        .select({
            code: sharedLinks.code,
            views: sharedLinks.views,
            dailyViews: sharedLinks.dailyViews,
            expiresAt: sharedLinks.expiresAt,
            revoked: sharedLinks.revoked,
        })
        .from(sharedLinks)
        .where(inArray(sharedLinks.code, codes));

export type LinkState = 'live' | 'expired' | 'revoked';
export const linkState = (l: Pick<SharedLink, 'revoked' | 'expiresAt'>): LinkState =>
    l.revoked ? 'revoked' : l.expiresAt && l.expiresAt.getTime() <= Date.now() ? 'expired' : 'live';

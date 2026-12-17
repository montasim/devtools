import { createHash, randomBytes, randomInt, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

import { eq, sql } from 'drizzle-orm';

import { db } from '@/server/db/client.server';
import { type SharedLink, sharedLinks } from '@/server/db/schema';

const scryptAsync = promisify(scrypt) as (
    password: string,
    salt: Buffer,
    length: number,
) => Promise<Buffer>;

const ALPHABET = 'abcdefghijkmnopqrstuvwxyz23456789';

export const sha256 = (text: string) => createHash('sha256').update(text).digest('hex');

export const newOwnerToken = () => randomBytes(24).toString('base64url');

const newCode = () =>
    Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');

export async function hashPassword(password: string) {
    const salt = randomBytes(16);
    const hash = await scryptAsync(password, salt, 32);
    return `${salt.toString('hex')}:${hash.toString('hex')}`;
}

export async function verifyPassword(password: string, stored: string) {
    const [salt, hash] = stored.split(':');
    if (!salt || !hash) return false;
    const given = await scryptAsync(password, Buffer.from(salt, 'hex'), 32);
    const expected = Buffer.from(hash, 'hex');
    return expected.length === given.length && timingSafeEqual(expected, given);
}

export async function insertLink(values: Omit<typeof sharedLinks.$inferInsert, 'code'>) {
    for (let attempt = 0; attempt < 5; attempt += 1) {
        const [row] = await db()
            .insert(sharedLinks)
            .values({ ...values, code: newCode() })
            .onConflictDoNothing()
            .returning();
        if (row) return row;
    }
    throw new Error('Could not create a link right now. Try again.');
}

export const findLink = async (code: string): Promise<SharedLink | undefined> =>
    (await db().select().from(sharedLinks).where(eq(sharedLinks.code, code)).limit(1))[0];

export const countView = (code: string) =>
    db()
        .update(sharedLinks)
        .set({ views: sql`${sharedLinks.views} + 1` })
        .where(eq(sharedLinks.code, code));

export const revokeLink = (code: string) =>
    db().update(sharedLinks).set({ revoked: true }).where(eq(sharedLinks.code, code));

export type LinkState = 'live' | 'expired' | 'revoked';

export const linkState = (link: Pick<SharedLink, 'revoked' | 'expiresAt'>, now = Date.now()) =>
    link.revoked
        ? 'revoked'
        : link.expiresAt && link.expiresAt.getTime() <= now
          ? 'expired'
          : 'live';

import { createHash } from 'node:crypto';

import { and, eq, isNull, sql } from 'drizzle-orm';

import { db } from '@/server/db/client.server';
import { apiKeys } from '@/server/db/schema';
import { sharedLimit } from '@/server/shared-limit.server';
import '@/server/net.server';

export const KEY_RATE_LIMIT = 300;
const MAX_BODY_BYTES = 5_000_000;
export const KEY_PREFIX = 'dtk_';
const CACHE_MS = 60_000;

export const CORS: Record<string, string> = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, X-API-Key, Content-Type',
    'Access-Control-Expose-Headers': 'X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Reset',
    'Access-Control-Max-Age': '86400',
};

export const preflight = () => new Response(null, { status: 204, headers: CORS });

export const reply = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
    Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...CORS, ...headers } });

export const replyError = (
    status: number,
    code: string,
    message: string,
    headers: Record<string, string> = {},
) => reply({ error: { code, message } }, status, headers);

export const sha256 = (text: string) => createHash('sha256').update(text).digest('hex');

export type Owner = { id: string; name: string };

const checked = new Map<string, { owner: Owner | null; until: number }>();

export function keyFrom(request: Request) {
    const bearer = request.headers.get('authorization')?.match(/^Bearer\s+(\S+)$/i)?.[1];
    const key = bearer ?? request.headers.get('x-api-key')?.trim();
    return key?.startsWith(KEY_PREFIX) ? key : null;
}

export const forgetKey = (key: string) => void checked.delete(sha256(key));

async function ownerOf(key: string) {
    const hash = sha256(key);
    const now = Date.now();
    const hit = checked.get(hash);
    if (hit && hit.until > now) return hit.owner;
    const [row] = await db()
        .select({ id: apiKeys.id, name: apiKeys.name })
        .from(apiKeys)
        .where(and(eq(apiKeys.keyHash, hash), isNull(apiKeys.revokedAt)));
    const owner = row ?? null;
    if (checked.size > 10_000) checked.clear();
    checked.set(hash, { owner, until: now + CACHE_MS });
    return owner;
}

export async function authorize(
    request: Request,
): Promise<{ headers: Record<string, string>; owner: Owner } | { response: Response }> {
    const key = keyFrom(request);
    if (!key)
        return {
            response: replyError(
                401,
                'missing_key',
                'Send your API key as "Authorization: Bearer dtk_…" or the X-API-Key header.',
            ),
        };
    let owner: Owner | null;
    try {
        owner = await ownerOf(key);
    } catch {
        return {
            response: replyError(
                503,
                'unavailable',
                'Keys can’t be checked right now. Try again shortly.',
            ),
        };
    }
    if (!owner)
        return { response: replyError(401, 'invalid_key', 'This API key is unknown or revoked.') };
    void db()
        .update(apiKeys)
        .set({ requests: sql`${apiKeys.requests} + 1`, lastUsedAt: new Date() })
        .where(eq(apiKeys.id, owner.id))
        .catch(() => undefined);
    const limit = await sharedLimit(`v1:${owner.id}`, KEY_RATE_LIMIT, 60_000);
    const headers = {
        'X-RateLimit-Limit': String(KEY_RATE_LIMIT),
        'X-RateLimit-Remaining': String(limit.remaining),
        'X-RateLimit-Reset': String(Math.ceil(limit.resetAt / 1000)),
    };
    if (!limit.success)
        return {
            response: replyError(
                429,
                'rate_limited',
                `More than ${KEY_RATE_LIMIT} calls a minute with this key. Wait for the reset.`,
                {
                    ...headers,
                    'Retry-After': String(
                        Math.max(1, Math.ceil((limit.resetAt - Date.now()) / 1000)),
                    ),
                },
            ),
        };
    return { headers, owner };
}

export async function readBody(
    request: Request,
): Promise<{ body: unknown } | { response: Response }> {
    const raw = await request.text();
    if (raw.length > MAX_BODY_BYTES)
        return { response: replyError(413, 'too_large', 'The request body is larger than 5 MB.') };
    try {
        return { body: JSON.parse(raw) as unknown };
    } catch {
        return {
            response: replyError(
                400,
                'bad_json',
                'The body is not valid JSON. Send Content-Type: application/json and a JSON object.',
            ),
        };
    }
}

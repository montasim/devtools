import { checkApiKey, keyFrom, type KeyOwner } from './api-keys.server';
import { rateLimit } from './rate-limit';

/**
 * Plumbing every /api/v1 route shares: CORS (the API is meant to be called from other apps),
 * JSON replies with one error shape, the API key check and per-key rate limits.
 */

/** Calls per key per minute. */
export const KEY_RATE_LIMIT = 300;
/** Largest request body accepted, in bytes. */
export const MAX_BODY_BYTES = 5_000_000;

export const CORS: Record<string, string> = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, X-API-Key, Content-Type',
    'Access-Control-Expose-Headers': 'X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Reset',
    'Access-Control-Max-Age': '86400',
};

export const preflight = () => new Response(null, { status: 204, headers: CORS });

export function reply(body: unknown, status = 200, headers: Record<string, string> = {}) {
    return Response.json(body, {
        status,
        headers: { 'Cache-Control': 'no-store', ...CORS, ...headers },
    });
}

export const replyError = (
    status: number,
    code: string,
    message: string,
    extra: object = {},
    headers: Record<string, string> = {},
) => reply({ error: { code, message, ...extra } }, status, headers);

/** The caller's address, for limits on calls that come without a key. */
export const clientAddress = (request: Request) =>
    request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';

/**
 * The key's owner, or a ready 401/429 reply. `headers` carries the rate-limit headers to send
 * with the answer.
 */
export async function authorize(
    request: Request,
): Promise<{ owner: KeyOwner; headers: Record<string, string> } | { response: Response }> {
    const key = keyFrom(request);
    if (!key)
        return {
            response: replyError(
                401,
                'missing_key',
                'Send your API key as "Authorization: Bearer dtk_…" (or the X-API-Key header). Get one at /api-keys.',
            ),
        };
    let owner: KeyOwner | null;
    try {
        owner = await checkApiKey(key);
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
    const limit = rateLimit(`v1:${owner.id}`, { limit: KEY_RATE_LIMIT, windowMs: 60_000 });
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
                {},
                {
                    ...headers,
                    'Retry-After': String(
                        Math.max(1, Math.ceil((limit.resetAt - Date.now()) / 1000)),
                    ),
                },
            ),
        };
    return { owner, headers };
}

/** The JSON body, or a ready 400/413 reply. */
export async function readBody(
    request: Request,
): Promise<{ body: unknown } | { response: Response }> {
    const length = Number(request.headers.get('content-length') ?? 0);
    if (length > MAX_BODY_BYTES)
        return { response: replyError(413, 'too_large', 'The request body is larger than 5 MB.') };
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

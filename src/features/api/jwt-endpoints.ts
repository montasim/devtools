import { z } from 'zod';

import {
    decodeJwt,
    JWT_ALGS,
    jwtStatus,
    jwtWarnings,
    signJwt,
    timeClaims,
    verifyJwt,
    type JwtAlg,
} from '@/features/security/jwt';

import type { Endpoint } from './endpoint';
import { asData, carrying } from './generators-endpoints';

const ALGS = [...JWT_ALGS] as [JwtAlg, ...JwtAlg[]];
const now = z
    .number()
    .int()
    .optional()
    .describe('The time to judge exp and nbf by, in Unix seconds (now when left out)');

/** The REST API of the JWT tool: decode, verify and sign, with the page's own code. */
export const JWT_ENDPOINTS: Endpoint[] = [
    {
        slug: 'decode',
        task: 'jwt-decode',
        summary: 'Decode',
        description:
            'A JSON Web Token’s header and payload, its time claims as dates, and what to watch out for. The signature isn’t checked: use verify.',
        input: 'text',
        inputAbout: 'The token (a leading “Bearer ” is ignored)',
        output: 'json',
        options: z.object({ now }),
        run: (o, input) => {
            const d = decodeJwt(input);
            const at = (o.now as number | undefined) ?? Math.floor(Date.now() / 1000);
            const data = {
                header: d.header,
                payload: d.payload,
                signature: d.signature,
                status: jwtStatus(d.payload, at),
                times: timeClaims(d.payload, at),
                warnings: jwtWarnings(d, at),
            };
            return carrying(
                JSON.stringify(d.payload, null, 2),
                'jwt.json',
                data,
                'application/json',
            );
        },
        shape: asData,
        example: {
            body: {
                input: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c',
                options: { now: 1516242622 },
            },
            result: {
                header: { alg: 'HS256', typ: 'JWT' },
                payload: { sub: '1234567890', name: 'John Doe', iat: 1516239022 },
                signature: 'SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c',
                status: 'active',
                times: [
                    {
                        claim: 'iat',
                        name: 'Issued',
                        seconds: 1516239022,
                        date: '2018-01-18T01:30:22Z',
                        relative: '1 hour ago',
                    },
                ],
                warnings: ['No expiry (exp): it is valid forever once signed.'],
            },
        },
    },
    {
        slug: 'verify',
        task: 'jwt-decode',
        summary: 'Verify',
        description:
            'Whether a token’s signature matches a key: the secret for HS256/384/512, or a PEM public key, JWK or JWKS (picked by kid) for RS, PS and ES. Expiry is reported too.',
        input: 'text',
        inputAbout: 'The token',
        output: 'json',
        options: z.object({
            key: z
                .string()
                .min(1)
                .max(20_000)
                .describe('The secret (HS*), or a PEM public key, JWK or JWKS (RS*, PS*, ES*)'),
            now,
        }),
        run: async (o, input) => {
            const v = await verifyJwt(input, o.key as string);
            const at = (o.now as number | undefined) ?? Math.floor(Date.now() / 1000);
            const data = { ...v, status: jwtStatus(decodeJwt(input).payload, at) };
            return carrying(v.valid ? 'valid' : 'invalid', 'jwt-verify.txt', data);
        },
        shape: asData,
        example: {
            body: {
                input: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c',
                options: { key: 'your-256-bit-secret' },
            },
            result: {
                valid: true,
                alg: 'HS256',
                reason: 'The signature matches: the token was signed with this key and not changed since.',
                status: 'active',
            },
        },
    },
    {
        slug: 'sign',
        task: 'jwt-sign',
        summary: 'Sign',
        description:
            'A signed token from a payload: HS* with a secret, RS*, PS* and ES* with a PEM private key (PKCS#8) or private JWK. ttl adds iat and exp.',
        input: 'json',
        inputAbout: 'The payload: a JSON object',
        output: 'text',
        options: z.object({
            alg: z
                .enum(ALGS)
                .default('HS256')
                .describe(`Algorithm: ${ALGS.join(', ')}`),
            key: z
                .string()
                .min(1)
                .max(20_000)
                .describe('The secret (HS*), or a PEM private key or private JWK'),
            header: z
                .record(z.string(), z.unknown())
                .default({})
                .describe('Extra header fields, like {"kid": "key-1"}'),
            ttl: z
                .number()
                .int()
                .min(1)
                .max(10 * 365 * 86_400)
                .optional()
                .describe('Seconds until it expires: sets iat to now and exp to now + ttl'),
        }),
        run: async (o, input) => {
            let payload: unknown;
            try {
                payload = JSON.parse(input);
            } catch {
                throw new Error('The payload isn’t valid JSON.');
            }
            if (!payload || typeof payload !== 'object' || Array.isArray(payload))
                throw new Error('The payload must be a JSON object.');
            const at = Math.floor(Date.now() / 1000);
            const body = o.ttl
                ? { ...(payload as object), iat: at, exp: at + (o.ttl as number) }
                : (payload as Record<string, unknown>);
            const token = await signJwt(
                o.header as Record<string, unknown>,
                body,
                o.alg as JwtAlg,
                o.key as string,
            );
            return carrying(token, 'token.jwt', { output: token, header: decodeJwt(token).header });
        },
        shape: asData,
        example: {
            body: {
                input: { sub: '1234567890', name: 'John Doe', iat: 1516239022 },
                options: { alg: 'HS256', key: 'your-256-bit-secret' },
            },
            result: {
                output: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c',
                header: { alg: 'HS256', typ: 'JWT' },
            },
        },
    },
];

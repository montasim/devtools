import { v1 as uuidV1, v4 as uuidV4, v7 as uuidV7, validate, version as uuidVersion } from 'uuid';

import { generateNanoids, validateNanoid, validateUlid } from '@legacy/id/utils/id-operations';

/** UUIDs, ULIDs and Nano IDs: made and checked here for the UUID & IDs pages and their REST API. */

export type IdKind = 'uuid' | 'ulid' | 'nanoid';
export const VERSIONS = [
    { value: 'v4', label: 'v4 · random' },
    { value: 'v7', label: 'v7 · time-ordered' },
    { value: 'v1', label: 'v1 · time + node' },
] as const;
export type Version = (typeof VERSIONS)[number]['value'];

const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
/** The moment inside a ULID: its first 10 characters are milliseconds since 1970, in base 32. */
export function ulidTime(id: string): Date | null {
    let ms = 0;
    for (const ch of id.slice(0, 10).toUpperCase()) {
        const v = CROCKFORD.indexOf(ch);
        if (v < 0) return null;
        ms = ms * 32 + v;
    }
    return new Date(ms);
}
/**
 * A ULID to the spec: 10 characters of milliseconds since 1970, then 16 random characters, all
 * Crockford base 32. (The old tool encoded the bytes left-aligned, which put the time 2 bits off.)
 */
export function makeUlid(now = Date.now()): string {
    let time = '';
    for (let t = now, i = 0; i < 10; i++, t = Math.floor(t / 32)) time = CROCKFORD[t % 32] + time;
    const random = crypto.getRandomValues(new Uint8Array(16));
    return time + Array.from(random, (b) => CROCKFORD[b & 31]).join('');
}

/** The moment inside a UUID v7: its first 48 bits are milliseconds since 1970. */
export const uuidV7Time = (id: string) => new Date(parseInt(id.replace(/-/g, '').slice(0, 12), 16));
export const when = (d: Date | null) =>
    d && !Number.isNaN(+d) ? d.toISOString().replace('.000Z', 'Z') : undefined;

/** A new set of IDs of one kind. */
export function makeIds(
    kind: IdKind,
    {
        count,
        version,
        size,
        alphabet,
    }: { count: number; version: Version; size: number; alphabet: string },
): string[] {
    if (kind === 'ulid') return Array.from({ length: count }, () => makeUlid());
    if (kind === 'nanoid') return generateNanoids(size, alphabet, count);
    const make = (): string =>
        version === 'v7' ? uuidV7() : version === 'v1' ? uuidV1() : uuidV4();
    return Array.from({ length: count }, make);
}

/** The moment an ID was made, when it carries one (ULID, UUID v7), as ISO text. */
export const idTime = (kind: IdKind, version: Version, id: string) =>
    kind === 'ulid'
        ? when(ulidTime(id))
        : kind === 'uuid' && version === 'v7'
          ? when(uuidV7Time(id))
          : undefined;

/** Whether an ID someone gave you is valid, and what it is. */
export function checkId(kind: IdKind, value: string, nano: { size: number; alphabet: string }) {
    const v = value.trim();
    if (kind === 'uuid')
        return validate(v)
            ? { ok: true, text: `Valid UUID v${uuidVersion(v)}`, version: uuidVersion(v) }
            : { ok: false, text: 'Not a UUID' };
    if (kind === 'ulid')
        return validateUlid(v)
            ? { ok: true, text: `Valid ULID · ${when(ulidTime(v)) ?? ''}`, time: when(ulidTime(v)) }
            : { ok: false, text: '26 characters of Crockford base 32' };
    const r = validateNanoid(v, nano.alphabet, nano.size);
    return r.valid
        ? { ok: true, text: 'Valid for these settings' }
        : { ok: false, text: r.reason ?? 'Invalid' };
}

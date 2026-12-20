const MOST_PER_CALL = 65_536;

export function randomBytes(count: number) {
    const bytes = new Uint8Array(count);
    for (let at = 0; at < count; at += MOST_PER_CALL)
        crypto.getRandomValues(bytes.subarray(at, Math.min(count, at + MOST_PER_CALL)));
    return bytes;
}

const word = new Uint32Array(1);

export function randomBelow(size: number) {
    if (!Number.isInteger(size) || size < 1 || size > 2 ** 32)
        throw new RangeError(`Can’t pick from ${size} choices`);
    const limit = 2 ** 32 - (2 ** 32 % size);
    for (;;) {
        crypto.getRandomValues(word);
        const value = word[0] ?? 0;
        if (value < limit) return value % size;
    }
}

export const randomPick = <Item>(items: readonly Item[]) =>
    items[randomBelow(items.length)] as Item;

export const randomPicks = (items: readonly string[], count: number) =>
    Array.from({ length: count }, () => randomPick(items)).join('');

export const hexOf = (bytes: Uint8Array) =>
    Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');

export function base64Of(bytes: Uint8Array, url = false) {
    let binary = '';
    for (let at = 0; at < bytes.length; at += 0x8000)
        binary += String.fromCharCode(...bytes.subarray(at, at + 0x8000));
    const text = btoa(binary);
    return url ? text.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : text;
}

console.assert(
    Array.from({ length: 3000 }, () => randomBelow(3)).every((value) => value >= 0 && value < 3) &&
        randomBelow(1) === 0 &&
        randomBytes(70_000).length === 70_000,
    'random picks stay in range and large byte counts are filled',
);

console.assert(
    base64Of(new Uint8Array([77, 97, 110, 77])) === 'TWFuTQ==' &&
        base64Of(new Uint8Array([251, 255]), true) === '-_8' &&
        hexOf(new Uint8Array([0, 15, 255])) === '000fff',
    'base64, base64url and hex encodings',
);

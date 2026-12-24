export type HexFind = { needle: number[]; hits: number[] };

export type NeedleMode = 'auto' | 'hex' | 'text';

const HEX_BYTES = /^(?:0x)?([0-9a-f]{2})+$/i;

export function hexNeedle(query: string, mode: NeedleMode = 'auto') {
    const text = query.trim();
    if (!text) return [];
    const compact = text.replace(/0x/gi, '').replace(/[\s,:-]+/g, '');
    const asHex =
        mode === 'hex' ||
        (mode === 'auto' &&
            HEX_BYTES.test(compact) &&
            (/[\s,:-]/.test(text) || /\d/.test(compact) || /^0x/i.test(text)));
    if (asHex) {
        if (!/^([0-9a-f]{2})+$/i.test(compact)) return undefined;
        return compact.match(/../g)?.map((pair) => parseInt(pair, 16)) ?? [];
    }
    return [...new TextEncoder().encode(mode === 'text' ? query : text)];
}

export function findBytes(bytes: number[] | Uint8Array, query: string, mode: NeedleMode = 'auto') {
    const needle = hexNeedle(query, mode) ?? [];
    const hits: number[] = [];
    if (needle.length)
        for (let at = 0; at + needle.length <= bytes.length; at++)
            if (needle.every((byte, i) => bytes[at + i] === byte)) hits.push(at);
    return { needle, hits } satisfies HexFind;
}

const SAMPLE = [0x7f, 0x45, 0x4c, 0x46, 0x02, 0x45, 0x4c, 0xc3, 0xa9];
console.assert(findBytes(SAMPLE, '7F 45').hits.join() === '0', 'hex bytes with a space');
console.assert(findBytes(SAMPLE, '454c').hits.join() === '1,5', 'hex bytes run together');
console.assert(findBytes(SAMPLE, 'ELF').hits.join() === '1', 'ASCII text');
console.assert(findBytes(SAMPLE, 'é').hits.join() === '7', 'text is searched as UTF-8 bytes');
console.assert(findBytes(SAMPLE, '45', 'text').hits.length === 0, 'text mode never reads hex');
console.assert(hexNeedle('4', 'hex') === undefined, 'half a byte is not a hex search');
console.assert(findBytes(SAMPLE, 'zz').hits.length === 0, 'not found');
console.assert(findBytes(SAMPLE, '').needle.length === 0, 'empty search finds nothing');

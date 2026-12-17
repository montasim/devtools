export type HexFind = { needle: number[]; hits: number[] };

export function hexNeedle(query: string) {
    const text = query.trim();
    if (!text) return [];
    const compact = text.replace(/\s+/g, '');
    if (/^([0-9a-f]{2})+$/i.test(compact) && (/\s/.test(text) || /\d/.test(compact)))
        return compact.match(/../g)?.map((pair) => parseInt(pair, 16)) ?? [];
    return [...text].map((char) => char.charCodeAt(0) & 0xff);
}

export function findBytes(bytes: number[], query: string): HexFind {
    const needle = hexNeedle(query);
    const hits: number[] = [];
    if (needle.length)
        for (let at = 0; at + needle.length <= bytes.length; at++)
            if (needle.every((byte, i) => bytes[at + i] === byte)) hits.push(at);
    return { needle, hits };
}

const SAMPLE = [0x7f, 0x45, 0x4c, 0x46, 0x02, 0x45, 0x4c];
console.assert(findBytes(SAMPLE, '7F 45').hits.join() === '0', 'hex bytes with a space');
console.assert(findBytes(SAMPLE, '454c').hits.join() === '1,5', 'hex bytes run together');
console.assert(findBytes(SAMPLE, 'ELF').hits.join() === '1', 'ASCII text');
console.assert(findBytes(SAMPLE, 'zz').hits.length === 0, 'not found');
console.assert(findBytes(SAMPLE, '').needle.length === 0, 'empty search finds nothing');

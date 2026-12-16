export const DIGEST_LENGTHS: Record<string, number> = {
    'SHA-1': 40,
    'SHA-256': 64,
    'SHA-384': 96,
    'SHA-512': 128,
};

export function sampleDigest(name: string, algorithm: string) {
    let h = 2166136261;
    for (const char of `${name}:${algorithm}`) h = Math.imul(h ^ char.charCodeAt(0), 16777619);
    return Array.from({ length: DIGEST_LENGTHS[algorithm] ?? 64 }, () => {
        h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
        return (h >>> 28).toString(16);
    }).join('');
}

export function compareDigest(digest: string, expected: string) {
    const clean = expected.trim().toLowerCase().split(/\s+/)[0] ?? '';
    if (!clean) return 'none' as const;
    return clean === digest ? ('match' as const) : ('differs' as const);
}

console.assert(sampleDigest('a', 'SHA-512').length === 128, 'SHA-512 is 128 hex digits');
console.assert(
    compareDigest('abc', ' ABC  file.dmg') === 'match',
    'expected digest ignores case and the file name',
);

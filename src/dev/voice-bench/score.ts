const UNITS: Record<string, number> = {
    zero: 0,
    one: 1,
    two: 2,
    three: 3,
    four: 4,
    five: 5,
    six: 6,
    seven: 7,
    eight: 8,
    nine: 9,
    ten: 10,
    eleven: 11,
    twelve: 12,
    thirteen: 13,
    fourteen: 14,
    fifteen: 15,
    sixteen: 16,
    seventeen: 17,
    eighteen: 18,
    nineteen: 19,
};
const TENS: Record<string, number> = {
    twenty: 20,
    thirty: 30,
    forty: 40,
    fifty: 50,
    sixty: 60,
    seventy: 70,
    eighty: 80,
    ninety: 90,
};

/** Spelled numbers become digits ("eight hundred" → "800"), so "90" and "ninety" score the same. */
function digits(words: string[]) {
    const out: string[] = [];
    let n: number | undefined;
    const flush = () => {
        if (n !== undefined) out.push(String(n));
        n = undefined;
    };
    for (const w of words) {
        if (w in UNITS) n = (n ?? 0) + UNITS[w];
        else if (w in TENS) n = (n ?? 0) + TENS[w];
        else if (w === 'hundred' && n !== undefined) n *= 100;
        else {
            flush();
            out.push(w);
        }
    }
    flush();
    return out;
}

/** Lower case, no punctuation, one spelling per file format or term. */
export function normalize(text: string) {
    const t = text
        .toLowerCase()
        .replace(/%/g, ' percent ')
        .replace(/\bj\.?\s?p\.?\s?e?\.?\s?g\b|\bjpeg\b/g, 'jpg')
        .replace(/\bp\.?\s?n\.?\s?g\b/g, 'png')
        .replace(/\bp\.?\s?d\.?\s?f\b/g, 'pdf')
        .replace(/\bq\.?\s?r\b/g, 'qr')
        .replace(/\bc\.?\s?s\.?\s?v\b/g, 'csv')
        .replace(/\bj\.?\s?s\.?\s?o\.?\s?n\b|\bjason\b/g, 'json')
        .replace(/\bweb\s?p\b/g, 'webp')
        .replace(/\bbase\s?64\b/g, 'base64')
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();
    return t ? digits(t.split(' ')) : [];
}

/** Word edits (substitutions, insertions, deletions) needed to turn the heard words into the said ones. */
export function wordErrors(said: string, heard: string) {
    const a = normalize(said);
    const b = normalize(heard);
    let row = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
        const next = [i];
        for (let j = 1; j <= b.length; j++)
            next[j] = Math.min(
                row[j] + 1,
                next[j - 1] + 1,
                row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
            );
        row = next;
    }
    return { errors: row[b.length], words: a.length };
}

// Self-checks: the scoring must not penalise spelling the same thing another way
const same = (x: string, y: string) => wordErrors(x, y).errors === 0;
console.assert(
    same(
        'Rotate it 90 degrees and convert it to JPG',
        'rotate it ninety degrees and convert it to J.P.E.G.',
    ),
);
console.assert(same('Resize to 800 pixels', 'Resize to eight hundred pixels.'));
console.assert(same('WebP at 80 percent quality', 'web p at 80% quality'));
console.assert(wordErrors('make it black and white', 'make it black white').errors === 1);

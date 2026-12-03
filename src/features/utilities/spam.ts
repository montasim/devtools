/*
 * Spam trigger words: one pattern of every phrase (longest first), so "free gift" is found once
 * as itself rather than also as "free". Edges are letters and digits, not \b, so "100%" and "$$$"
 * are found too. Used by the Spam words page and the /api/spam-words/check endpoint.
 */
import rawWords from '@legacy/spam-words/data/words.json';

export interface SpamWord {
    word: string;
    category: string;
}
export const SPAM_WORDS: SpamWord[] = (rawWords as { word: string; category: string }[]).map(
    ({ word, category }) => ({ word, category }),
);
export const SPAM_CATEGORIES = [...new Set(SPAM_WORDS.map((w) => w.category))].sort((a, b) =>
    a === 'General' ? 1 : b === 'General' ? -1 : a.localeCompare(b),
);

/** Lower case, one kind of apostrophe and single spaces: how phrases are compared. */
const key = (s: string) => s.toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, ' ');
const CATEGORY_OF = new Map(SPAM_WORDS.map((w) => [key(w.word), w.category]));
let pattern: RegExp | null = null;
/** Built on first use: a few hundred phrases, longest first, spaces matching any run of spaces. */
function spamPattern() {
    pattern ??= new RegExp(
        `(?<![\\p{L}\\p{N}])(?:${[...CATEGORY_OF.keys()]
            .sort((a, b) => b.length - a.length)
            .map((w) =>
                w
                    .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
                    .replace(/\s+/g, '\\s+')
                    .replace(/'/g, "['’]"),
            )
            .join('|')})(?![\\p{L}\\p{N}])`,
        'giu',
    );
    return pattern;
}

export interface SpamHit {
    /** Where it is in the text, for highlighting. */
    start: number;
    end: number;
    /** The list's phrase it matched. */
    word: string;
    category: string;
}

/** Every trigger in the text, in order. */
export function findSpam(text: string): SpamHit[] {
    const hits: SpamHit[] = [];
    const re = spamPattern();
    re.lastIndex = 0;
    for (let m = re.exec(text); m; m = re.exec(text)) {
        const word = key(m[0]);
        hits.push({
            start: m.index,
            end: m.index + m[0].length,
            word,
            category: CATEGORY_OF.get(word) ?? 'General',
        });
    }
    return hits;
}

export type SpamRisk = 'none' | 'low' | 'medium' | 'high';

/** How likely filters are to flag it: by distinct triggers and how dense they are. */
export function spamRisk(hits: SpamHit[], text: string): SpamRisk {
    if (!hits.length) return 'none';
    const distinct = new Set(hits.map((h) => h.word)).size;
    const words = Math.max(1, text.split(/\s+/).filter(Boolean).length);
    const per100 = (hits.length / words) * 100;
    if (distinct >= 8 || per100 >= 8) return 'high';
    if (distinct >= 4 || per100 >= 4) return 'medium';
    return 'low';
}

/** Each trigger found once, with how often: most frequent first. */
export function spamTally(hits: SpamHit[]) {
    const out = new Map<string, { word: string; category: string; count: number }>();
    for (const h of hits) {
        const seen = out.get(h.word);
        if (seen) seen.count++;
        else out.set(h.word, { word: h.word, category: h.category, count: 1 });
    }
    return [...out.values()].sort((a, b) => b.count - a.count || a.word.localeCompare(b.word));
}

/** The Browse search: part of a phrase, lowercased. */
export const spamWordMatches = (w: SpamWord, q: string) => w.word.toLowerCase().includes(q);

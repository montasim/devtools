import { franc } from 'franc-min';

const wordSegmenter = new Intl.Segmenter(undefined, { granularity: 'word' });
const sentenceSegmenter = new Intl.Segmenter(undefined, { granularity: 'sentence' });
const characterSegmenter = new Intl.Segmenter();

function wordsOf(text: string) {
    const words: string[] = [];
    for (const part of wordSegmenter.segment(text)) if (part.isWordLike) words.push(part.segment);
    return words;
}

export function textMetrics(text: string) {
    const words = wordsOf(text);
    let characters = 0;
    let withoutWhitespace = 0;
    for (const { segment } of characterSegmenter.segment(text)) {
        characters++;
        if (!/^\s+$/u.test(segment)) withoutWhitespace++;
    }
    let sentences = 0;
    for (const part of sentenceSegmenter.segment(text)) if (part.segment.trim()) sentences++;
    const lines = text.split(/\r\n|\r|\n/);
    let longestLine = 0;
    let blankLines = 0;
    let paragraphs = 0;
    let inParagraph = false;
    for (const line of lines) {
        longestLine = Math.max(longestLine, Array.from(line).length);
        if (line.trim()) {
            if (!inParagraph) paragraphs++;
            inParagraph = true;
        } else {
            blankLines++;
            inParagraph = false;
        }
    }
    return {
        words: words.length,
        uniqueWords: new Set(words.map((word) => word.toLowerCase())).size,
        characters,
        withoutWhitespace,
        bytes: new TextEncoder().encode(text).length,
        sentences,
        paragraphs,
        lines: text ? lines.length : 0,
        blankLines: text ? blankLines : 0,
        longestLine,
    };
}

const languageNames = new Intl.DisplayNames(['en'], { type: 'language' });
const LANGUAGE_MIN = 40;

/**
 * The text's language, from its letter patterns (franc-min: 82 languages, no download). Under a
 * sentence or two it guesses wrong ("Hello world" reads as Somali), so short text says so.
 */
export function detectLanguage(text: string) {
    if (text.trim().length < LANGUAGE_MIN) return 'Not enough text';
    const code = franc(text, { minLength: LANGUAGE_MIN });
    if (code === 'und') return 'Unknown';
    try {
        return languageNames.of(code) ?? code;
    } catch {
        return code;
    }
}

export function readingDuration(words: number, wordsPerMinute: number) {
    const seconds = Math.ceil((words * 60) / wordsPerMinute);
    const minutes = Math.floor(seconds / 60);
    const rest = seconds % 60;
    if (!minutes) return `${rest} sec`;
    return rest ? `${minutes} min ${rest} sec` : `${minutes} min`;
}

export function repeatedWords(text: string) {
    const words = wordsOf(text).map((word) => word.toLowerCase());
    const counts = new Map<string, { uses: number; consecutive: number }>();
    for (const [index, word] of words.entries()) {
        const count = counts.get(word) ?? { uses: 0, consecutive: 0 };
        count.uses++;
        if (word === words[index - 1]) count.consecutive++;
        counts.set(word, count);
    }
    return [...counts]
        .filter(([, count]) => count.uses > 1)
        .sort((a, b) => b[1].uses - a[1].uses)
        .map(([word, { uses, consecutive }]) => ({
            Word: word,
            Uses: uses,
            Consecutive: consecutive,
        }));
}

export function repeatedPhrases(text: string, length: number) {
    const counts = new Map<string, number>();
    for (const { segment } of sentenceSegmenter.segment(text)) {
        const words = wordsOf(segment.toLowerCase());
        for (let index = 0; index <= words.length - length; index++) {
            const phrase = words.slice(index, index + length).join(' ');
            counts.set(phrase, (counts.get(phrase) ?? 0) + 1);
        }
    }
    return [...counts]
        .filter(([, uses]) => uses > 1)
        .sort((a, b) => b[1] - a[1])
        .map(([phrase, uses]) => ({ Phrase: phrase, Uses: uses }));
}

/** English Flesch reading ease, estimated from vowel groups. */
export function readingEase(text: string, sentences: number) {
    const words = text.toLowerCase().match(/[a-z]+(?:'[a-z]+)?/g) ?? [];
    if (!words.length || !sentences) return '—';
    let syllables = 0;
    for (const word of words) {
        const stem = word.length > 3 ? word.replace(/(?:[^l]e|ed|es)$/, '') : word;
        syllables += Math.max(1, stem.match(/[aeiouy]+/g)?.length ?? 0);
    }
    const score = 206.835 - 1.015 * (words.length / sentences) - 84.6 * (syllables / words.length);
    return String(Math.round(score));
}

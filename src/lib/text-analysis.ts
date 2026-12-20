import { STOP_WORDS } from '@/lib/meaning';
import { sentencesOf, wordsOf } from '@/lib/text-counts';
import { textStats, timeFor } from '@/lib/text-tools';

const WIDTH = 22;
const row = (label: string, value: string | number) =>
    `${label.padEnd(WIDTH)}${typeof value === 'number' ? value.toLocaleString('en') : value}`;
const share = (part: number, whole: number) => `${Math.round((part / Math.max(1, whole)) * 100)}%`;
const one = (value: number) => (Math.round(value * 10) / 10).toLocaleString('en');

export function syllables(word: string) {
    const plain = word.toLowerCase().replace(/[^a-z]/g, '');
    if (!plain) return 0;
    if (plain.length <= 3) return 1;
    const groups = plain.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').match(/[aeiouy]{1,2}/g);
    return Math.max(1, groups?.length ?? 1);
}

const ease = (score: number) =>
    score >= 90
        ? 'very easy'
        : score >= 80
          ? 'easy'
          : score >= 70
            ? 'fairly easy'
            : score >= 60
              ? 'plain English'
              : score >= 50
                ? 'fairly difficult'
                : score >= 30
                  ? 'difficult'
                  : 'very difficult';

export function textAnalysis(lines: string[], readingSpeed: number, speakingSpeed: number) {
    const stats = textStats(lines);
    const text = lines.join('\n');
    const words = wordsOf(text)
        .filter((word) => !/^(?:https?:\/\/|www\.)|@/.test(word))
        .map((word) => word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}.]+$/gu, ''))
        .map((word) => (/\p{L}\.\p{L}/u.test(word) ? word : word.replace(/\.+$/, '')));
    const sentences = sentencesOf(text)
        .map((part) => wordsOf(part).length)
        .filter(Boolean);
    const longest = words.reduce((a, b) => ([...b].length > [...a].length ? b : a), '');
    const letters = words.reduce((sum, word) => sum + [...word].length, 0);
    const long = words.filter((word) => [...word].length >= 7).length;
    const latin = words.filter((word) => /[a-z]/i.test(word));
    const counts = new Map<string, number>();
    for (const word of words) {
        const key = word.toLowerCase().replace(/[’']s$/, '');
        if (key.length < 3 || STOP_WORDS.has(key) || /^\d+$/.test(key)) continue;
        counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    const top = [...counts.entries()]
        .filter(([, count]) => count > 1)
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .slice(0, 5);
    const perSentence =
        sentences.reduce((sum, count) => sum + count, 0) / Math.max(1, sentences.length);
    const out = [
        'Counts',
        row('Words', stats.words),
        row(
            'Unique words',
            `${stats.unique.toLocaleString('en')} (${share(stats.unique, stats.words)})`,
        ),
        row('Characters', stats.characters),
        row('  without spaces', stats.noSpaces),
        row('Sentences', stats.sentences),
        row('Paragraphs', stats.paragraphs),
        row(
            'Lines',
            `${stats.lines.toLocaleString('en')} (${stats.filled.toLocaleString('en')} not empty)`,
        ),
        '',
        'Time',
        row('Reading time', `${timeFor(stats.words, readingSpeed)} at ${readingSpeed} wpm`),
        row('Speaking time', `${timeFor(stats.words, speakingSpeed)} at ${speakingSpeed} wpm`),
        '',
        'Sentences and words',
        row(
            'Words per sentence',
            sentences.length
                ? `${one(perSentence)} average · longest ${Math.max(...sentences)}`
                : '—',
        ),
        row('Letters per word', words.length ? `${one(letters / words.length)} average` : '—'),
        row(
            'Long words',
            `${long.toLocaleString('en')} (${share(long, words.length)}) with 7+ letters`,
        ),
        row('Longest word', longest || '—'),
    ];
    if (latin.length >= 10 && latin.length * 2 >= words.length && sentences.length) {
        const perWord = latin.reduce((sum, word) => sum + syllables(word), 0) / latin.length;
        const score = Math.min(
            100,
            Math.max(0, Math.round(206.835 - 1.015 * perSentence - 84.6 * perWord)),
        );
        const grade = Math.max(0, 0.39 * perSentence + 11.8 * perWord - 15.59);
        out.push(
            '',
            'Readability (English)',
            row('Reading ease', `${score} · ${ease(score)}`),
            row('School grade', `${one(grade)} (Flesch–Kincaid)`),
        );
    }
    if (top.length)
        out.push(
            '',
            'Most used words',
            ...top.map(([word, count]) => row(`  ${word}`, `${count} times`)),
        );
    return out;
}

console.assert(
    syllables('the') === 1 && syllables('reading') === 2 && syllables('analysis') === 4,
    'syllables are counted by vowel groups',
);
console.assert(
    textAnalysis(['Cats like milk. Cats sleep a lot.'], 200, 130).includes(
        row('Words per sentence', '3.5 average · longest 4'),
    ),
    'sentence lengths count words',
);
console.assert(
    textAnalysis(['Cats like milk. Cats sleep a lot.'], 200, 130).at(-1) ===
        row('  cats', '2 times'),
    'most used words skip stop words and need two uses',
);
console.assert(
    !textAnalysis(['Mail ana@northwind.io or see https://northwind.io/docs'], 200, 130).some(
        (line) => line.includes('northwind'),
    ),
    'addresses are left out of word analysis',
);
console.assert(
    textAnalysis(['Write to a@b.org. Then wait.'], 200, 130).some((line) =>
        line.endsWith('longest 3'),
    ),
    'an address ending a sentence keeps the sentences apart',
);
console.assert(
    !textAnalysis(['Short.'], 200, 130).some((line) => line.startsWith('Readability')),
    'readability needs enough English words',
);
console.assert(
    textAnalysis(['আমাদের নতুন গ্রন্থাগার সোমবার খুলবে। শিশুরা বই নিতে পারবে।'], 200, 130).some(
        (line) => line.endsWith('longest 5') && line.includes('4.5 average'),
    ),
    'words keep their vowel signs and । ends a sentence',
);

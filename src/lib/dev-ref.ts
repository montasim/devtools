import { csvFromRows } from '@/lib/file-formats';
import type { EmojiList } from '@/tools/text/emoji';
import type { RefEntry, RefNoun } from '@/tools/dev-ref/reference';

export type RefPage = { noun: RefNoun; exampleTitle?: string; glyphs?: boolean };

export const REF_PAGES: Record<string, RefPage> = {
    'regex-patterns': {
        noun: { one: 'pattern', many: 'patterns' },
        exampleTitle: 'Pattern',
    },
    'http-status-codes': { noun: { one: 'code', many: 'codes' } },
    'mime-type-lookup': { noun: { one: 'type', many: 'types' }, exampleTitle: 'Header' },
    'browser-info': { noun: { one: 'fact', many: 'facts' }, exampleTitle: 'Read it in code' },
    'keyboard-inspector': {
        noun: { one: 'key event', many: 'key events' },
        exampleTitle: 'Check in code',
    },
    'http-headers-reference': { noun: { one: 'header', many: 'headers' } },
    'git-command-reference': {
        noun: { one: 'command', many: 'commands' },
        exampleTitle: 'Command',
    },
    'ascii-table': {
        noun: { one: 'character', many: 'characters' },
        exampleTitle: 'Character',
    },
    'unicode-lookup': {
        noun: { one: 'character', many: 'characters' },
        exampleTitle: 'Character',
        glyphs: true,
    },
    'content-types': { noun: { one: 'content type', many: 'content types' } },
    emoji: { noun: { one: 'emoji', many: 'emoji' }, exampleTitle: 'Emoji', glyphs: true },
};

export const refKey = (entry: RefEntry) => `${entry.value}|${entry.name}|${entry.detail}`;

const hex = (char: string) => (char.codePointAt(0) ?? 0).toString(16).toUpperCase();

export const emojiEntries = ({ emoji }: EmojiList): RefEntry[] =>
    emoji.map(({ emoji: glyph, name, category, keywords }) => {
        const points = [...glyph].map((char) => `U+${hex(char).padStart(4, '0')}`).join(' ');
        return {
            value: glyph,
            name: name.charAt(0).toUpperCase() + name.slice(1),
            detail: `${points} · ${category}`,
            category,
            facts: {
                'Code points': points,
                Group: category,
                HTML: [...glyph].map((char) => `&#x${hex(char)};`).join(''),
                ...(keywords.length ? { Keywords: keywords.join(', ') } : {}),
            },
            example: [glyph],
        };
    });

export function refCsv(entries: RefEntry[]) {
    const labels = [...new Set(entries.flatMap((entry) => Object.keys(entry.facts)))];
    return csvFromRows([
        ['Value', 'Name', 'Detail', 'Category', ...labels, 'Example'],
        ...entries.map((entry) => [
            entry.value,
            entry.name,
            entry.detail,
            entry.category,
            ...labels.map((label) => entry.facts[label] ?? ''),
            entry.example?.join('\n') ?? '',
        ]),
    ]);
}

console.assert(
    emojiEntries({
        count: 1,
        emoji: [{ emoji: '👍', name: 'thumbs up', category: 'People & Body', keywords: [] }],
    })
        .map(refKey)
        .join() === '👍|Thumbs up|U+1F44D · People & Body',
    'emoji become entries',
);

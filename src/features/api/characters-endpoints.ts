import { z } from 'zod';

import {
    EMOJI_CATEGORIES,
    SKIN_TONE_CHOICES,
    UNICODE_CATEGORIES,
    type UnicodeEntry,
} from '@/features/json/engine/encode';

import { type Endpoint, noOptions, type Ran } from './endpoint';

/** The REST API of Unicode and Emoji (/api/v1/tools/<tool>/<slug>): find characters and emoji. */

const characters = (entries: UnicodeEntry[]) => ({ count: entries.length, characters: entries });
const listOf = ({ result }: Ran) => (result.view.kind === 'unicode' ? result.view.entries : []);

export const UNICODE_ENDPOINTS: Endpoint[] = [
    {
        slug: 'lookup',
        task: 'uni-lookup',
        summary: 'Lookup',
        description:
            'Find characters by name ("arrow"), by the character itself, or by code (U+2192), with their HTML, CSS, JavaScript and UTF-8 codes. Leave input out for the common ones.',
        input: 'text',
        inputAbout: 'What to find: a name, a character or a code like U+2192',
        optionalInput: true,
        options: z.object({
            category: z
                .enum(UNICODE_CATEGORIES as [string, ...string[]])
                .default('all')
                .describe(`Only this category: ${UNICODE_CATEGORIES.join(', ')}`),
        }),
        apply: (o, into) => {
            into.group = o.category as string;
        },
        shape: (r) => characters(listOf(r)),
        example: {
            body: { input: 'U+2192' },
            result: {
                count: 1,
                characters: [
                    {
                        char: '→',
                        codepoint: 8594,
                        name: 'Rightwards Arrow',
                        category: 'Symbol',
                        block: 'Arrows',
                        htmlDecimal: '&#8594;',
                        htmlHex: '&#x2192;',
                        css: '\\2192',
                        js: '\\u2192',
                        utf8Bytes: 'E2 86 92',
                    },
                ],
            },
        },
    },
    {
        slug: 'inspect',
        task: 'uni-inspect',
        summary: 'Inspect text',
        description:
            'Every character of the text, one by one: its name, category, block and codes.',
        input: 'text',
        options: noOptions,
        shape: (r) => characters(listOf(r)),
        example: {
            body: { input: 'é→' },
            result: {
                count: 2,
                characters: [
                    {
                        char: 'é',
                        codepoint: 233,
                        name: 'Letter U+00E9',
                        category: 'Letter',
                        block: '—',
                        htmlDecimal: '&#233;',
                        htmlHex: '&#x00E9;',
                        css: '\\00E9',
                        js: '\\u00E9',
                        utf8Bytes: 'C3 A9',
                    },
                    {
                        char: '→',
                        codepoint: 8594,
                        name: 'Rightwards Arrow',
                        category: 'Symbol',
                        block: 'Arrows',
                        htmlDecimal: '&#8594;',
                        htmlHex: '&#x2192;',
                        css: '\\2192',
                        js: '\\u2192',
                        utf8Bytes: 'E2 86 92',
                    },
                ],
            },
        },
    },
];

const TONES = SKIN_TONE_CHOICES.map((t) => t.value) as [string, ...string[]];

/** The emoji list is big: the server loads it before a call; the API page never does. */
type EmojiData = typeof import('@/features/json/engine/encode/emoji-data');
let emojiData: EmojiData | undefined;
const loadEmoji = async () => {
    emojiData ??= await import('@/features/json/engine/encode/emoji-data');
};

export const EMOJI_ENDPOINTS: Endpoint[] = [
    {
        slug: 'browse',
        task: 'emoji-browse',
        summary: 'Browse',
        description:
            'Find emoji by name or keyword ("party", "red heart"), optionally in one category and with a skin tone. Leave input out for all of them.',
        input: 'text',
        inputAbout: 'Words to find, like "party" or "red heart"',
        optionalInput: true,
        options: z.object({
            category: z
                .enum(['all', ...EMOJI_CATEGORIES])
                .default('all')
                .describe(`Only this category: all, ${EMOJI_CATEGORIES.join(', ')}`),
            skinTone: z
                .enum(TONES)
                .default('default')
                .describe(`Skin tone for the emoji that have one: ${TONES.join(', ')}`),
        }),
        ready: loadEmoji,
        run: (o, query) => {
            if (!emojiData) throw new Error('The emoji list is still loading; try again.');
            const d = emojiData;
            const tone = o.skinTone as Parameters<EmojiData['applySkinTone']>[1];
            const list = d
                .getFilteredGroups(
                    o.category as Parameters<EmojiData['getFilteredGroups']>[0],
                    query,
                )
                .flatMap((g) =>
                    g.emojis.map((e) => ({
                        emoji: e.skinToneSupport ? d.applySkinTone(e.emoji, tone) : e.emoji,
                        name: e.name,
                        category: g.name,
                        keywords: e.keywords,
                    })),
                );
            return {
                view: { kind: 'emoji', query, category: o.category as string, tone },
                copy: JSON.stringify(list, null, 2),
                filename: 'emoji.json',
                mime: 'application/json',
            };
        },
        shape: ({ result }) => {
            const list = JSON.parse(result.copy ?? '[]') as object[];
            return { count: list.length, emoji: list };
        },
        example: {
            body: { input: 'thumbs up', options: { skinTone: 'medium' } },
            result: {
                count: 1,
                emoji: [
                    {
                        emoji: '👍🏽',
                        name: 'thumbs up',
                        category: 'People & Body',
                        keywords: [
                            'thumbs_up',
                            'thumbsup',
                            'yes',
                            'awesome',
                            'good',
                            'agree',
                            'accept',
                            'cool',
                            'hand',
                            'like',
                            '+1',
                            'approve',
                            'body',
                            'ok',
                            'sign',
                            'thumb',
                        ],
                    },
                ],
            },
        },
    },
];

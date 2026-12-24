import { z } from 'zod';

import { countOf } from '@/lib/text-tools';
import { defineTool, ToolError } from '@/tools/define';

const CATEGORIES = [
    'all',
    'Smileys & Emotion',
    'People & Body',
    'Animals & Nature',
    'Food & Drink',
    'Travel & Places',
    'Activities',
    'Objects',
    'Symbols',
    'Flags',
] as const;
const TONES = ['default', 'light', 'medium_light', 'medium', 'medium_dark', 'dark'] as const;

export type EmojiFound = { emoji: string; name: string; category: string; keywords: string[] };
export type EmojiList = { count: number; emoji: EmojiFound[] };

const options = z.object({
    search: z
        .string()
        .max(200)
        .default('')
        .describe('Words to find, like "party" or "red heart". Empty lists them all'),
    category: z
        .enum(CATEGORIES)
        .default('all')
        .describe(`Only this category: ${CATEGORIES.join(', ')}`),
    skinTone: z
        .enum(TONES)
        .default('default')
        .describe(`Skin tone for the emoji that have one: ${TONES.join(', ')}`),
});

export const emojiLines = (list: EmojiList) =>
    list.emoji.map((entry) => `${entry.emoji}  ${entry.name} · ${entry.category}`).join('\n');

export const emojiBrowser = defineTool<typeof options, null, EmojiList>({
    id: 'emoji',
    description:
        'Find emoji by name or keyword ("party", "red heart"), optionally in one category and with a skin tone. An empty input lists them all.',
    input: 'none',
    output: 'json',
    options,
    run: async (_, settings) => {
        const data = await import('@/lib/emoji-data');
        const emoji = data.getFilteredGroups(settings.category, settings.search).flatMap((group) =>
            group.emojis.map((entry) => ({
                emoji: entry.skinToneSupport
                    ? data.applySkinTone(entry.emoji, settings.skinTone)
                    : entry.emoji,
                name: entry.name,
                category: group.name,
                keywords: entry.keywords,
            })),
        );
        if (!emoji.length)
            throw new ToolError('No emoji match', 'Try a shorter word, or choose All in Category.');
        return { count: emoji.length, emoji };
    },
    summary: (list) => [countOf(list.count, 'emoji', 'emoji')],
    downloads: ['JSON'],
    emailText: emojiLines,
    effects: 'none',
    runsIn: 'page',
    api: { group: 'emoji', slug: 'browse' },
    examples: [
        {
            input: null,
            options: { search: 'thumbs up', skinTone: 'medium' },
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
    ],
});

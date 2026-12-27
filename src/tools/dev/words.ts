import { z } from 'zod';

import { randomPicks } from '@/lib/secure-random';
import { countOf } from '@/lib/text-tools';
import { defineTool, ToolError } from '@/tools/define';
import { textTool } from '@/tools/dev/text-tool';

const PHRASES: Record<string, string[]> = {
    Urgency:
        'act now, act fast, urgent, limited time, expires today, last chance, final notice, hurry, don’t delay, while supplies last, only today, order now, offer expires, immediately, before it’s too late, deadline, time is running out, instant access, call now, apply now'.split(
            ', ',
        ),
    'Free or prize':
        'free gift, 100% free, free trial, free access, free money, winner, you have won, you’ve won, you have been selected, you’ve been selected, claim your prize, congratulations, no cost, free consultation, risk free, risk-free, gift card, bonus, prize, giveaway'.split(
            ', ',
        ),
    Money: 'make money, earn money, extra income, extra cash, cash bonus, double your, get paid, financial freedom, easy money, no credit check, lowest price, best price, save big, cheap, discount, million dollars, investment opportunity, passive income, get rich, refund, consolidate debt, eliminate debt, work from home'.split(
        ', ',
    ),
    'Too good to be true':
        '100% guaranteed, guaranteed, satisfaction guaranteed, miracle, no obligation, no strings attached, no catch, once in a lifetime, amazing, incredible deal, special promotion, exclusive deal, be your own boss, no experience, lose weight, as seen on'.split(
            ', ',
        ),
    'Pushy links':
        'click here, click below, click now, buy now, order today, sign up free, subscribe now, open immediately, visit our website, download now'.split(
            ', ',
        ),
    'Looks like phishing':
        'verify your account, confirm your account, account suspended, account has been suspended, update your payment, unusual activity, confirm your password, wire transfer, social security number, bank details, dear friend, dear customer, this is not spam, not spam'.split(
            ', ',
        ),
};
const WEIGHT: Record<string, number> = {
    Urgency: 1,
    'Free or prize': 1.5,
    Money: 1,
    'Too good to be true': 1,
    'Pushy links': 1,
    'Looks like phishing': 2,
    Style: 1,
};

type Hit = { phrase: string; kind: string; count: number };

export function spamHits(text: string): Hit[] {
    let rest = text.replace(/[\u2018\u2019]/g, "'");
    const hits: Hit[] = [];
    const all = Object.entries(PHRASES)
        .flatMap(([kind, phrases]) => phrases.map((phrase) => ({ kind, phrase })))
        .sort((a, b) => b.phrase.length - a.phrase.length);
    for (const { kind, phrase } of all) {
        const words = phrase
            .replace(/’/g, "'")
            .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
            .replace(/ /g, '\\s+');
        const pattern = new RegExp(`(?<![\\p{L}\\p{N}])${words}(?![\\p{L}\\p{N}])`, 'giu');
        const count = rest.match(pattern)?.length ?? 0;
        if (!count) continue;
        rest = rest.replace(pattern, (found) => '\u0001'.repeat(found.length));
        hits.push({ kind, phrase, count });
    }
    const marks = text.match(/[!?]{2,}/g)?.length ?? 0;
    if (marks) hits.push({ kind: 'Style', phrase: 'Repeated ! or ?', count: marks });
    const loud = text.match(/(?<!\p{L})\p{Lu}{4,}(?!\p{L})/gu)?.length ?? 0;
    if (loud > 1) hits.push({ kind: 'Style', phrase: 'Words in capitals', count: loud });
    const money = text.match(/[$€£]{2,}/g)?.length ?? 0;
    if (money) hits.push({ kind: 'Style', phrase: 'Repeated money signs', count: money });
    return hits;
}

const riskOf = (hits: Hit[]) => {
    const score = hits.reduce(
        (sum, hit) => sum + (WEIGHT[hit.kind] ?? 1) * Math.min(3, 1 + (hit.count - 1) / 2),
        0,
    );
    return score === 0 ? 'none' : score < 2.5 ? 'low' : score < 5 ? 'medium' : 'high';
};

export const spamWords = textTool({
    id: 'spam-words',
    description:
        'Find words and phrases in an email that spam filters and readers distrust, grouped by kind, with the risk.',
    run: (text) => {
        const hits = spamHits(text);
        const risk = riskOf(hits);
        if (!hits.length) return 'Risk: none\n\nNo listed spam phrases were found.';
        const kinds = [...new Set(hits.map((hit) => hit.kind))];
        const width = Math.max(...hits.map((hit) => hit.phrase.length));
        return [
            `Risk: ${risk}`,
            ...kinds.flatMap((kind) => [
                '',
                kind,
                ...hits
                    .filter((hit) => hit.kind === kind)
                    .map((hit) => `  ${hit.phrase.padEnd(width)}  ×${hit.count}`),
            ]),
        ].join('\n');
    },
    summary: (_result, _options, input) => {
        const hits = spamHits(input);
        return [
            `Risk ${riskOf(hits)}`,
            countOf(hits.length, 'phrase'),
            'Filters also weigh the sender and links',
        ];
    },
    api: ['spam-words', 'check'],
    examples: [
        [
            'Act now! This is a free gift, 100% guaranteed.',
            {},
            'Risk: medium\n\nToo good to be true\n  100% guaranteed  ×1\n\nFree or prize\n  free gift        ×1\n\nUrgency\n  act now          ×1',
        ],
    ],
});

const ALPHABETS = {
    default: 'useandom-26T198340PX75pxJACKVERYMINDBUSHWOLF_GQZbfghjklqvwyzrict',
    lowercase: 'abcdefghijklmnopqrstuvwxyz',
    uppercase: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
    numbers: '0123456789',
    nolookalikes: '6789BCDFGHJKLMNPQRTWbcdfghjkmnpqrtwz',
    hex: '0123456789abcdef',
};

const nanoOptions = z.object({
    size: z.number().int().min(2).max(256).default(21).describe('Characters in each ID'),
    alphabet: z
        .enum(['default', 'lowercase', 'uppercase', 'numbers', 'nolookalikes', 'hex', 'custom'])
        .default('default')
        .describe(
            'The characters to use; default is the URL-safe Nano ID set, custom takes them from characters',
        ),
    characters: z
        .string()
        .max(256)
        .default('')
        .describe('Your own characters, when alphabet is custom'),
    count: z.number().int().min(1).max(1000).default(5).describe('How many IDs to make'),
});

function lettersOf({ alphabet, characters }: z.infer<typeof nanoOptions>) {
    if (alphabet !== 'custom') return [...ALPHABETS[alphabet]];
    const own = [...new Set(characters.replace(/\s/g, ''))];
    if (own.length < 2)
        throw new ToolError(
            'Type your characters',
            'A custom alphabet needs at least 2 different characters.',
        );
    return own;
}

export const nanoIdGenerator = defineTool<typeof nanoOptions, unknown, string>({
    id: 'nano-id-generator',
    description:
        'Random, URL-safe Nano IDs with the length, alphabet and count you choose, made on this device.',
    input: 'none',
    output: 'text',
    options: nanoOptions,
    run: (_input, options) => {
        const letters = lettersOf(options);
        return Array.from({ length: options.count }, () => randomPicks(letters, options.size)).join(
            '\n',
        );
    },
    summary: (_result, options) => [
        countOf(options.count, 'ID'),
        `${Math.floor(options.size * Math.log2(lettersOf(options).length))} bits of randomness each`,
    ],
    downloads: ['Text'],
    emailText: (result) => result,
    effects: 'secret',
    runsIn: 'page',
    varies: true,
    api: { group: 'ids', slug: 'nanoid' },
    examples: [{ input: null, options: { size: 10, count: 1 }, result: 'x' }],
});

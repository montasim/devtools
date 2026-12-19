import { z } from 'zod';

import {
    countOf,
    fancyStyles,
    leetLevels,
    plainText,
    redact,
    REDACT_KINDS,
    SHORT_TEXT_LIMITS,
    textArt,
    type RedactKind,
} from '@/lib/text-tools';
import { ToolError } from '@/tools/define';
import { lineTool } from '@/tools/text/line-tool';

function shortText(lines: string[], id: string, what: string) {
    const text = lines.join(' ');
    const limit = SHORT_TEXT_LIMITS[id] ?? Infinity;
    if (text.length > limit)
        throw new ToolError(
            'Text too long',
            `${what} is for short text: use at most ${limit.toLocaleString('en')} characters.`,
        );
    return text;
}

const groupName = (group: string) => (group === 'all' ? 'all groups' : group);

export const fancyTextGenerator = lineTool({
    id: 'fancy-text-generator',
    api: ['fancy-text', 'generate'],
    description:
        'Write the text in Unicode letter styles (bold, italic, script, circled, small caps and more), one style per line with its name.',
    options: z.object({
        group: z
            .enum([
                'all',
                'Mathematical',
                'Enclosed',
                'Width / Case',
                'Script',
                'Combining',
                'Combined',
                'Transform',
            ])
            .default('all')
            .describe('Which family of styles to show'),
    }),
    lines: (lines, options) => {
        const styles = fancyStyles(
            shortText(lines, 'fancy-text-generator', 'Fancy text'),
            options.group,
        );
        const width = Math.max(...styles.map((style) => [...style.text].length)) + 3;
        return styles.map(
            (style) =>
                `${style.text}${' '.repeat(Math.max(1, width - [...style.text].length))}${style.name}`,
        );
    },
    summary: (result, options) =>
        `${countOf(result.length, 'style')} · ${groupName(options.group)}`,
    examples: [
        {
            input: 'Hi',
            options: { group: 'Enclosed' },
            result: 'Ⓗⓘ   Circled\nⒽⒾ   Circled Caps\n🅗i   Negative Circled\n🅗🅘   Negative Circled Caps\n🄷i   Squared\n🄷🄸   Squared Caps\n🅷i   Squared Negative\n🅷🅸   Squared Negative Caps\nH⒤   Parenthesized',
        },
    ],
});

export const fancyTextToPlainText = lineTool({
    id: 'fancy-text-to-plain-text',
    api: ['fancy-text', 'decode'],
    description:
        'Turn Unicode letter styles (bold, script, circled, small caps…) back into plain letters.',
    lines: (lines) => lines.map(plainText),
    summary: (result, _, input) => {
        const changed = input.reduce(
            (sum, line, at) =>
                sum +
                [...line].filter((char, index) => char !== [...(result[at] ?? '')][index]).length,
            0,
        );
        return `${countOf(changed, 'character')} converted`;
    },
    examples: [{ input: '𝐇𝐞𝐥𝐥𝐨 𝓦𝓸𝓻𝓵𝓭\nⓈⓘⓖⓝ ᴜᴘ', result: 'Hello World\nSign up' }],
});

export const leetText = lineTool({
    id: 'leet-text',
    api: ['leet-text', 'encode'],
    description:
        'Write the text in leet speak at several levels, one level per line with its name.',
    options: z.object({
        group: z
            .enum(['all', 'Standard', 'ASCII Art', 'Themed'])
            .default('all')
            .describe('Which family of levels to show'),
    }),
    lines: (lines, options) => {
        const levels = leetLevels(shortText(lines, 'leet-text', 'Leet text'), options.group);
        const width = Math.max(...levels.map((level) => level.text.length)) + 3;
        return levels.map((level) => `${level.text.padEnd(width)}${level.name}`);
    },
    summary: (result, options) =>
        `${countOf(result.length, 'level')} · ${groupName(options.group)}`,
    examples: [
        {
            input: 'elite',
            options: { group: 'Standard' },
            result: '3l173    Basic\n31173    Light 1337\n3|173    Classic 1337\n31!73    Standard\n3|_173   Binary Leet',
        },
    ],
});

export const textArtTool = lineTool({
    id: 'text-art',
    api: ['text-art', 'generate'],
    description:
        'Draw the text as large letters: ASCII banner, a box, Unicode blocks or Braille dots.',
    options: z.object({
        group: z
            .enum(['all', 'ASCII Banner', 'Text Box', 'Unicode Block', 'Braille Art'])
            .default('all')
            .describe('Which drawing style to use'),
    }),
    lines: (lines, options) => {
        const styles = textArt(shortText(lines, 'text-art', 'Text art'), options.group);
        return styles.flatMap((style, at) => [
            ...(at ? [''] : []),
            ...(styles.length > 1 ? [style.name] : []),
            ...style.lines,
        ]);
    },
    summary: (_, options, input) => {
        const styles = textArt(input.join(' '), options.group);
        const first = styles[0];
        return styles.length === 1 && first
            ? `${first.name} · ${countOf(first.lines.length, 'row')}`
            : countOf(styles.length, 'style');
    },
    examples: [
        {
            input: 'HI',
            options: { group: 'Text Box' },
            result: 'Single Border\n┌────┐\n│ HI │\n└────┘\n\nDouble Border\n╔════╗\n║ HI ║\n╚════╝\n\nRounded Border\n╭────╮\n│ HI │\n╰────╯\n\nBold Border\n┏━━━━┓\n┃ HI ┃\n┗━━━━┛\n\nStar Border\n******\n* HI *\n******\n\nHash Border\n######\n# HI #\n######\n\nDotted Border\n·────·\n│ HI │\n·────·\n\nArrow Border\n▶════◀\n│ HI │\n▶════◀\n\nClassic ASCII\n+----+\n| HI |\n+----+\n\nDashed Border\n┌╌╌╌╌┐\n╎ HI ╎\n└╌╌╌╌┘\n\nMixed Corners\n╓────╖\n║ HI ║\n╙────╜\n\nSpeech Bubble\n╭────╮\n│ HI │\n╰────╯\n  ╰─◂\n\nCode Block\n┌────┐\n│ HI │\n└────┘\n\nDouble Horizontal\n╒════╕\n│ HI │\n╘════╛\n\nDouble Vertical\n┌────┐\n║ HI ║\n└────┘\n\nThick Dashed\n┏╌╌╌╌┓\n╎ HI ╎\n┗╌╌╌╌┛\n\nWave Border\n~~~~~~\n| HI |\n~~~~~~\n\nOrnate Border\n❰════❱\n┃ HI ┃\n❰════❱\n\nBrace Border\n{----}\n| HI |\n{----}',
        },
    ],
});

const namesOf = (names: string[]) => names.map((name) => name.trim()).filter(Boolean);

const kindSwitch = (what: string, on = false) => z.boolean().default(on).describe(`Hide ${what}`);

const redactOptions = z.object({
    style: z
        .enum(['mask', 'placeholder', 'last-4'])
        .default('mask')
        .describe(
            'mask hides with █ blocks; placeholder writes [EMAIL_1] and so on; last-4 keeps the last 4 letters or digits, like •••• 4242',
        ),
    emails: kindSwitch('email addresses', true),
    phones: kindSwitch('phone numbers', true),
    cards: kindSwitch('payment card numbers', true),
    ibans: kindSwitch('IBAN bank account numbers'),
    ips: kindSwitch('IP addresses'),
    urls: kindSwitch('web addresses'),
    ssns: kindSwitch('US Social Security numbers'),
    dates: kindSwitch('dates like 2027-03-14 or 14/03/2027'),
    fullNames: kindSwitch('capitalised full names like Ada Lovelace'),
    names: z.array(z.string()).default([]).describe('Names or words to always hide'),
});

const redactWith = (lines: string[], options: z.infer<typeof redactOptions>) =>
    redact(lines, {
        style: options.style,
        kinds: (Object.keys(REDACT_KINDS) as RedactKind[]).filter((kind) => options[kind]),
        names: namesOf(options.names),
    });

export const textRedactor = lineTool({
    id: 'text-redactor',
    api: ['redactor', 'redact'],
    description:
        'Hide what you choose: email addresses, phone numbers and card numbers by default, and IBANs, IP addresses, web addresses, US Social Security numbers, dates, full names and names you list. Replace them with blocks, numbered placeholders, or keep the last 4 characters.',
    options: redactOptions,
    lines: (lines, options) => redactWith(lines, options).result,
    summary: (_, options, input) => {
        const { found } = redactWith(input, options);
        const total = [...found.values()].reduce((sum, count) => sum + count, 0);
        const kinds = [...found.keys()].map((kind) => kind.toLowerCase()).join(', ');
        return `${countOf(total, 'item')} ${options.style === 'placeholder' ? 'replaced' : 'masked'} · ${kinds || 'nothing found'}`;
    },
    effects: 'secret',
    examples: [
        {
            input: 'Write to ana@northwind.io or call +44 20 7946 0958.',
            options: { style: 'placeholder' },
            result: 'Write to [EMAIL_1] or call [PHONE_1].',
        },
        {
            input: 'Pay DE89 3704 0044 0532 0130 00 from 10.0.0.7',
            options: { style: 'last-4', ibans: true, ips: true },
            result: 'Pay •••• 3000 from •••• 0007',
        },
    ],
});

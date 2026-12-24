import { z } from 'zod';

import {
    countOf,
    fancyStyles,
    leetLevels,
    plainText,
    redact,
    REDACT_KINDS,
    STYLE_OUTPUT_LIMIT,
    styleCount,
    textArt,
    type RedactKind,
} from '@/lib/text-tools';
import { ToolError } from '@/tools/define';
import { transformText } from '@/lib/text-styles/fancy-styles';
import { lineTool } from '@/tools/text/line-tool';

const GROWTH = { fancy: 1.2, leet: 2, art: 25 };

function sized(
    lines: string[],
    kind: keyof typeof GROWTH,
    group: string,
    measure?: (sample: string) => number,
) {
    const text = lines.join('\n');
    const count = styleCount(kind, group);
    const sample = text.slice(0, 400);
    const growth = measure && sample ? measure(sample) / sample.length : count * GROWTH[kind];
    const size = text.length * growth;
    if (size > STYLE_OUTPUT_LIMIT)
        throw new ToolError(
            'Too much to write at once',
            `${countOf(count, 'style')} of this text would be about ${Math.round((size * 2) / 1e6)} MB. ${group === 'all' ? 'Pick one family in Group' : 'Use less text'}, or split the text into parts.`,
        );
    return text;
}

const blocks = (styles: { name: string; text: string }[]) =>
    styles.flatMap((style, at) => [...(at ? [''] : []), style.name, style.text]);

const groupName = (group: string) => (group === 'all' ? 'all groups' : group);

export const fancyTextGenerator = lineTool({
    id: 'fancy-text-generator',
    workerFrom: 3_000,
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
            sized(lines, 'fancy', options.group, (sample) =>
                fancyStyles(sample, options.group).reduce(
                    (sum, style) => sum + style.text.length * 2 + style.name.length,
                    0,
                ),
            ),
            options.group,
        );
        if (lines.length > 1) return blocks(styles);
        const width = Math.max(...styles.map((style) => [...style.text].length)) + 3;
        return styles.map(
            (style) =>
                `${style.text}${' '.repeat(Math.max(1, width - [...style.text].length))}${style.name}`,
        );
    },
    summary: (_, options) =>
        `${countOf(styleCount('fancy', options.group), 'style')} · ${groupName(options.group)}`,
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
    workerFrom: 20_000,
    api: ['fancy-text', 'decode'],
    description:
        'Turn Unicode letter styles (bold, script, circled, small caps…) back into plain letters.',
    lines: (lines) => lines.map(plainText),
    summary: (result, _, input) => {
        const changed = input.reduce((sum, line, at) => {
            const after = [...(result[at] ?? '')];
            return sum + [...line].filter((char, index) => char !== after[index]).length;
        }, 0);
        return `${countOf(changed, 'character')} converted`;
    },
    examples: [{ input: '𝐇𝐞𝐥𝐥𝐨 𝓦𝓸𝓻𝓵𝓭\nⓈⓘⓖⓝ ᴜᴘ', result: 'Hello World\nSign up' }],
});

export const leetText = lineTool({
    id: 'leet-text',
    workerFrom: 20_000,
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
        const levels = leetLevels(
            sized(lines, 'leet', options.group, (sample) =>
                leetLevels(sample, options.group).reduce(
                    (sum, level) => sum + level.text.length * 2 + level.name.length,
                    0,
                ),
            ),
            options.group,
        );
        if (lines.length > 1) return blocks(levels);
        const width = Math.max(...levels.map((level) => level.text.length)) + 3;
        return levels.map((level) => `${level.text.padEnd(width)}${level.name}`);
    },
    summary: (_, options) =>
        `${countOf(styleCount('leet', options.group), 'level')} · ${groupName(options.group)}`,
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
    workerFrom: 500,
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
        const styles = textArt(sized(lines, 'art', options.group), options.group);
        return styles.flatMap((style, at) => [
            ...(at ? [''] : []),
            ...(styles.length > 1 ? [style.name] : []),
            ...style.lines,
        ]);
    },
    summary: (result, options) => {
        const count = styleCount('art', options.group);
        return count === 1 ? `${countOf(result.length, 'row')}` : countOf(count, 'style');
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
            'mask hides with █ blocks; placeholder writes [EMAIL_1] and so on, the same label for the same value; last-4 keeps the last 4 digits of card, IBAN, phone and SSN numbers, like •••• 4242, and hides everything else',
        ),
    emails: kindSwitch('email addresses', true),
    phones: kindSwitch('phone numbers', true),
    cards: kindSwitch('payment card numbers', true),
    ibans: kindSwitch('IBAN bank account numbers'),
    ips: kindSwitch('IP addresses'),
    urls: kindSwitch('web addresses'),
    ssns: kindSwitch('US Social Security numbers'),
    dates: kindSwitch('real calendar dates like 2027-03-14, 14/03/2027 or 14.03.2027'),
    fullNames: kindSwitch('capitalized full names like Ada Lovelace'),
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
            result: 'Pay •••• 3000 from ••••',
        },
    ],
});

const MARKS: Record<string, string> = { line: '\u0336', short: '\u0335', slash: '\u0338' };

const styled = (line: string, style: string) =>
    MARKS[style]
        ? [...line].map((char) => (char === ' ' ? char : char + MARKS[style])).join('')
        : transformText(line, style);

const letterTool = (
    id: string,
    slug: string,
    description: string,
    choices: [label: string, style: string][],
    example: { input: string; result: string },
) => {
    const labels = choices.map(([label]) => label) as [string, ...string[]];
    const styleOf = new Map(choices);
    const flip = slug === 'upside-down';
    return lineTool({
        id,
        workerFrom: 20_000,
        api: ['fancy-text', slug],
        description,
        options: z.object({
            style: z
                .enum(labels)
                .default(labels[0])
                .describe('Which letter style to write the text in'),
        }),
        lines: (lines, options) => {
            const style = styleOf.get(options.style) ?? choices[0]?.[1] ?? '';
            const size = lines.reduce((sum, line) => sum + line.length * 3, 0);
            if (size > STYLE_OUTPUT_LIMIT)
                throw new ToolError(
                    'Too much to write at once',
                    `The styled text would be about ${Math.round((size * 2) / 1e6)} MB. Use less text, or split it into parts.`,
                );
            const result = lines.map((line) => styled(line, style));
            return flip ? result.reverse() : result;
        },
        none: ['No letters to style', 'The text has no letters or digits. Type words to style.'],
        summary: (result, options) =>
            `${countOf(result.filter(Boolean).length, 'line')} styled${labels.length > 1 ? ` · ${options.style}` : ''}`,
        examples: [example],
    });
};

export const boldTextGenerator = letterTool(
    'bold-text-generator',
    'bold',
    'Write the text in bold Unicode letters that paste into posts, bios and names.',
    [
        ['Serif', 'bold'],
        ['Sans', 'sans-bold'],
        ['Serif italic', 'bold-italic'],
        ['Sans italic', 'sans-bold-italic'],
        ['Script', 'bold-script'],
        ['Gothic', 'bold-fraktur'],
    ],
    { input: 'Hi 2', result: '𝐇𝐢 2' },
);

export const italicTextGenerator = letterTool(
    'italic-text-generator',
    'italic',
    'Write the text in italic Unicode letters that paste into posts, bios and names.',
    [
        ['Serif', 'italic'],
        ['Sans', 'sans-italic'],
        ['Bold serif', 'bold-italic'],
        ['Bold sans', 'sans-bold-italic'],
    ],
    { input: 'Hi', result: '𝐻𝑖' },
);

export const cursiveTextGenerator = letterTool(
    'cursive-text-generator',
    'cursive',
    'Write the text in cursive script Unicode letters that paste into posts, bios and names.',
    [
        ['Script', 'script'],
        ['Bold script', 'bold-script'],
    ],
    { input: 'Hi', result: 'ℋ𝒾' },
);

export const strikethroughText = letterTool(
    'strikethrough-text',
    'strikethrough',
    'Strike through the text with combining marks, so it stays crossed out when pasted.',
    [
        ['Line', 'line'],
        ['Short line', 'short'],
        ['Slash', 'slash'],
    ],
    { input: 'no way', result: 'n\u0336o\u0336 w\u0336a\u0336y\u0336' },
);

export const upsideDownText = letterTool(
    'upside-down-text',
    'upside-down',
    'Turn the text upside down with flipped Unicode letters; several lines come out in reverse order, as if the text were rotated.',
    [['Upside down', 'upside-down']],
    { input: 'hello\nworld', result: 'plɹoʍ\nollǝɥ' },
);

export const smallCapsText = letterTool(
    'small-caps-text',
    'small-caps',
    'Write lower-case letters as small capitals that paste into posts, bios and names.',
    [['Small caps', 'small-caps']],
    { input: 'Hello', result: 'Hᴇʟʟᴏ' },
);

export const bubbleText = letterTool(
    'bubble-text',
    'bubble',
    'Write the text in circled or squared Unicode letters; filled circles and squares exist only as capitals.',
    [
        ['Circles', 'circled'],
        ['Filled circles', 'negative-circled-caps'],
        ['Squares', 'squared-caps'],
        ['Filled squares', 'squared-negative-caps'],
    ],
    { input: 'Hi 1', result: 'Ⓗⓘ ①' },
);

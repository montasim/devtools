export const AI_CLEAN_STEPS = [
    {
        value: 'invisible',
        label: 'Remove invisible characters',
        title: 'Keep emoji and script joiners',
    },
    {
        value: 'spaces',
        label: 'Normalize spaces',
        title: 'Change nonbreaking and unusual spaces to ordinary spaces',
    },
    {
        value: 'quotes',
        label: 'Straighten quotes and ellipses',
        title: 'Use ASCII quotes and three dots',
    },
    { value: 'dashes', label: 'Replace long dashes', title: 'Use ASCII dashes' },
    {
        value: 'markdown',
        label: 'Remove common Markdown',
        title: 'Keep link labels and preserve code',
    },
    {
        value: 'citations',
        label: 'Remove citation markers',
        title: 'Remove common citation markers outside code',
    },
    {
        value: 'whitespace',
        label: 'Trim whitespace',
        title: 'Trim trailing spaces and collapse excess blank lines',
    },
] as const;

export type AiCleanStep = (typeof AI_CLEAN_STEPS)[number]['value'];

export const DEFAULT_AI_STEPS: AiCleanStep[] = [
    'invisible',
    'spaces',
    'quotes',
    'citations',
    'whitespace',
];

const transforms: Record<AiCleanStep, (text: string) => string> = {
    invisible: (text) =>
        text.replace(/[\u00ad\u200b\u200e\u200f\u202a-\u202e\u2060\u2066-\u2069\ufeff]/g, ''),
    spaces: (text) => text.replace(/[\u00a0\u2000-\u200a\u202f\u205f\u3000]/g, ' '),
    quotes: (text) => text.replace(/[“”„]/g, '"').replace(/[‘’‚]/g, "'").replace(/…/g, '...'),
    dashes: (text) => text.replace(/–/g, '-').replace(/[ \t]*—[ \t]*/g, ' - '),
    markdown: (text) =>
        text
            .replace(/^ {0,3}#{1,6}[ \t]+(?=\S)/gm, '')
            .replace(/\[([^\]\r\n]+)\]\([^\s)\r\n]+\)/g, '$1')
            .replace(
                /(?<![\p{L}\p{N}_])(\*\*|__|\*|_)(?=\S)([^\r\n]+?)\1(?![\p{L}\p{N}_])/gu,
                '$2',
            ),
    citations: (text) =>
        text
            .replace(
                /[ \t]*(?:【\d+†[^】\r\n]*】|:contentReference\[oaicite:\d+\]\{index=\d+\})/g,
                '',
            )
            .replace(/(?<=[.!?])[ \t]*(?:\[\d+(?:[ ,]+\d+)*\])+(?=\s|$)/g, ''),
    whitespace: (text) =>
        text
            .replace(/[ \t]+(?=\r?$)/gm, '')
            .replace(/(?:\r?\n){4,}/g, '\n\n\n')
            .trim(),
};

/** Cleanup applies in the same order for the browser, shared results and REST calls. */
export function cleanAiText(input: string, steps: readonly AiCleanStep[] = DEFAULT_AI_STEPS) {
    const selected = new Set(steps);
    // Protect fenced and inline code from markup and citation removal.
    const code =
        /(^ {0,3}(?:\x60{3,}|~{3,})[^\r\n]*\r?\n[\s\S]*?(?:^ {0,3}(?:\x60{3,}|~{3,})[ \t]*(?=\r?$)|(?![\s\S]))|\x60+[^\x60\r\n]+\x60+)/m;
    const pieces =
        selected.has('markdown') || selected.has('citations') ? input.split(code) : [input];
    const cleaned = pieces
        .map((part, index) =>
            AI_CLEAN_STEPS.reduce((text, { value }) => {
                if (value === 'whitespace' || !selected.has(value)) return text;
                if (index % 2 && (value === 'markdown' || value === 'citations')) return text;
                return transforms[value](text);
            }, part),
        )
        .join('');
    return selected.has('whitespace') ? transforms.whitespace(cleaned) : cleaned;
}

/*
 * Text tools: change case and clean up. Each line is converted on its own, so a list stays a list.
 * Words are found across spaces, punctuation and camelCase humps ("userID" → user, ID).
 */

export const TEXT_CASES = [
    { value: 'upper', label: 'UPPERCASE' },
    { value: 'lower', label: 'lowercase' },
    { value: 'title', label: 'Title Case' },
    { value: 'sentence', label: 'Sentence case' },
    { value: 'camel', label: 'camelCase' },
    { value: 'pascal', label: 'PascalCase' },
    { value: 'snake', label: 'snake_case' },
    { value: 'constant', label: 'CONSTANT_CASE' },
    { value: 'kebab', label: 'kebab-case' },
    { value: 'dot', label: 'dot.case' },
    { value: 'path', label: 'path/case' },
    { value: 'slug', label: 'url-slug' },
    { value: 'inverse', label: 'iNVERSE cASE' },
] as const;
export type TextCase = (typeof TEXT_CASES)[number]['value'];

export const CLEAN_STEPS = [
    {
        value: 'trim-lines',
        label: 'Trim each line',
        title: 'Remove spaces at the start and end of every line',
    },
    {
        value: 'spaces',
        label: 'Single spaces',
        title: 'Runs of spaces and tabs become one space (lines stay)',
    },
    { value: 'empty', label: 'Drop empty lines', title: 'Remove lines with nothing on them' },
    {
        value: 'duplicates',
        label: 'Drop duplicates',
        title: 'Keep the first of each repeated line',
    },
    {
        value: 'numbers',
        label: 'Drop line numbers',
        title: 'Remove "1." "2)" "[3]" at the start of lines',
    },
    { value: 'tags', label: 'Strip HTML tags', title: 'Remove <tags>, keep their text' },
    {
        value: 'quotes',
        label: 'Straight quotes',
        title: 'Turn “ ” ‘ ’ into " and \', and … into ...',
    },
    {
        value: 'sort',
        label: 'Sort A → Z',
        title: 'Sort lines alphabetically (numbers in order: 2 before 10)',
    },
] as const;
export type CleanStep = (typeof CLEAN_STEPS)[number]['value'];

/** The words of a line: "userID-list v2" → user, ID, list, v2. */
export function words(line: string): string[] {
    return (
        line
            .replace(/([\p{Ll}\d])(\p{Lu})/gu, '$1 $2') // fooBar → foo Bar
            .replace(/(\p{Lu}+)(\p{Lu}\p{Ll})/gu, '$1 $2') // HTMLParser → HTML Parser
            .match(/[\p{L}\p{N}]+/gu) ?? []
    );
}

/** Letters without accents, for URLs: “Crème Brûlée & Straße” → creme brulee strasse. */
const FOLD: Record<string, string> = {
    ß: 'ss',
    æ: 'ae',
    œ: 'oe',
    ø: 'o',
    đ: 'd',
    ð: 'd',
    ł: 'l',
    þ: 'th',
    ı: 'i',
};
const ascii = (line: string) =>
    line
        .toLowerCase()
        .replace(/[ßæœøđðłþı]/g, (c) => FOLD[c] ?? c)
        .normalize('NFKD')
        .replace(/\p{M}/gu, '');

const cap = (w: string) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();

function convertLine(line: string, to: TextCase): string {
    switch (to) {
        case 'upper':
            return line.toUpperCase();
        case 'lower':
            return line.toLowerCase();
        case 'inverse':
            return [...line]
                .map((c) => (c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase()))
                .join('');
        case 'title':
            // Keep the line's own spacing and punctuation; small words stay small mid-sentence
            return line
                .toLowerCase()
                .replace(/[\p{L}\p{N}][\p{L}\p{N}'’]*/gu, (w, at: number) =>
                    at > 0 && /^(a|an|and|as|at|but|by|for|in|of|on|or|the|to|via|vs)$/.test(w)
                        ? w
                        : cap(w),
                );
        case 'sentence':
            return line
                .toLowerCase()
                .replace(
                    /(^\s*|[.!?]\s+)(\p{L})/gu,
                    (_, before: string, c: string) => before + c.toUpperCase(),
                );
        case 'slug':
            // Only a–z, 0–9 and single dashes: safe in any URL
            return (
                ascii(line)
                    .match(/[a-z0-9]+/g)
                    ?.join('-') ?? ''
            );
        default: {
            const ws = words(line);
            if (!ws.length) return line;
            switch (to) {
                case 'camel':
                    return ws.map((w, i) => (i ? cap(w) : w.toLowerCase())).join('');
                case 'pascal':
                    return ws.map(cap).join('');
                case 'snake':
                    return ws.map((w) => w.toLowerCase()).join('_');
                case 'constant':
                    return ws.map((w) => w.toUpperCase()).join('_');
                case 'kebab':
                    return ws.map((w) => w.toLowerCase()).join('-');
                case 'dot':
                    return ws.map((w) => w.toLowerCase()).join('.');
                case 'path':
                    return ws.map((w) => w.toLowerCase()).join('/');
            }
        }
    }
    return line;
}

export const convertCase = (text: string, to: TextCase) =>
    text
        .split('\n')
        .map((l) => convertLine(l, to))
        .join('\n');

/** The chosen steps, always in the order listed (trim before dropping empties, sort last). */
export function cleanText(text: string, steps: readonly CleanStep[]): string {
    const on = new Set(steps);
    let lines = text.split(/\r?\n/);
    if (on.has('tags')) lines = lines.map((l) => l.replace(/<[^>]*>/g, ''));
    if (on.has('quotes'))
        lines = lines.map((l) =>
            l.replace(/[“”„]/g, '"').replace(/[‘’‚]/g, "'").replace(/…/g, '...'),
        );
    if (on.has('numbers')) lines = lines.map((l) => l.replace(/^\s*(?:\d+[.)]|\[\d+\])\s*/, ''));
    if (on.has('spaces')) lines = lines.map((l) => l.replace(/[ \t ]+/g, ' '));
    if (on.has('trim-lines')) lines = lines.map((l) => l.trim());
    if (on.has('empty')) lines = lines.filter((l) => l.trim());
    if (on.has('duplicates')) lines = [...new Set(lines)];
    if (on.has('sort'))
        lines = [...lines].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    return lines.join('\n');
}

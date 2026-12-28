import { expect, test } from '@playwright/test';

import { pagesFor } from '../src/lib/app-routes';
import { ALL_TOOLS, matchTools, TOOL_TOTAL } from '../src/lib/catalog';

const placeOf = (query: string, id: string) =>
    matchTools(query, TOOL_TOTAL).findIndex((hit) => hit.tool.id === id);

const firstFor = (query: string) => matchTools(query, 1)[0]?.tool.id ?? 'nothing';

test('every tool comes first for its own name, however it is typed', () => {
    const wrong = ALL_TOOLS.flatMap(({ tool: { id, name } }) =>
        [name, name.toLowerCase(), name.toUpperCase(), `  ${name}  `]
            .filter((query) => placeOf(query, id) !== 0)
            .map((query) => `${query} → ${firstFor(query)}`),
    );
    expect(wrong).toEqual([]);
});

test('every tool is found by its name without spaces', () => {
    const wrong = ALL_TOOLS.filter(({ tool: { id, name } }) => {
        const place = placeOf(name.replace(/\s+/g, '').toLowerCase(), id);
        return place < 0 || place > 2;
    });
    expect(wrong.map((hit) => hit.tool.name)).toEqual([]);
});

test('every tool stays in the list while its name is typed', () => {
    const lost = ALL_TOOLS.filter((_, at) => at % 5 === 0).flatMap(({ tool: { id, name } }) =>
        Array.from({ length: name.length - 1 }, (_, at) => name.slice(0, at + 1)).filter(
            (typed) => /[a-z0-9]$/i.test(typed) && placeOf(typed, id) < 0,
        ),
    );
    expect(lost).toEqual([]);
});

const QUERIES: [string, string][] = [
    ['jsno', 'jsonpath-tester'],
    ['passwrod generator', 'password-generator'],
    ['compres image', 'image-compressor'],
    ['qrcode', 'qr-code-generator'],
    ['wordcount', 'word-counter'],
    ['json2csv', 'json-to-csv'],
    ['png2jpg', 'png-to-jpg'],
    ['jpeg to png', 'jpg-to-png'],
    ['base-64 encoder', 'base64-encoder'],
    ['b64', 'base64-encoder'],
    ['mp4 to mp3', 'extract-audio-from-video'],
    ['pptx to pdf', 'powerpoint-to-pdf'],
    ['wi-fi', 'wifi-qr-code'],
    ['2fa', 'totp-generator'],
    ['colour picker', 'color-picker'],
    ['greyscale', 'grayscale-image'],
    ['résumé', 'resume-builder'],
    ['no background', 'remove-background'],
    ['“json diff”', 'json-diff'],
];

for (const [query, id] of QUERIES)
    test(`“${query}” finds ${id}`, () => {
        expect(firstFor(query)).toBe(id);
    });

test('signs, emoji, code words and long text never break the search', () => {
    for (const query of ['', ' ', '(', ')[', '\\', '.*', '%', '😀', 'constructor', '__proto__'])
        expect(() => matchTools(query, TOOL_TOTAL), query).not.toThrow();
    expect(matchTools('hello')).toEqual([]);
    expect(matchTools('😀')).toEqual([]);
    const began = performance.now();
    matchTools('json qwertyuiop '.repeat(5000), TOOL_TOTAL);
    expect(performance.now() - began).toBeLessThan(1000);
});

test('a search lists every match, not the first forty', () => {
    const pdf = matchTools('pdf', TOOL_TOTAL).filter((hit) => /pdf/i.test(hit.tool.name));
    expect(pdf).toHaveLength(ALL_TOOLS.filter((hit) => /pdf/i.test(hit.tool.name)).length);
    expect(pdf.length).toBeGreaterThan(40);
});

test('pages are found by two letters and through a slip', () => {
    expect(pagesFor('ai').map((page) => page.label)).toContain('AI workspace');
    expect(pagesFor('chat').map((page) => page.label)).toContain('AI workspace');
    expect(pagesFor('setings').map((page) => page.label)).toContain('Settings');
    expect(pagesFor('(')).toEqual([]);
});

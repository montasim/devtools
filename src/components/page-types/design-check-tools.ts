import { nearestPassing } from '@/lib/contrast';
import { cssFile } from '@/lib/css-file';
import type { SvgFacts } from '@/lib/svg-facts';

type Values = Record<string, unknown>;

const FALLBACKS: Record<string, string> = {
    Georgia: 'serif',
    'Times New Roman': 'serif',
    'Courier New': 'monospace',
};
const family = (font: unknown) => {
    const name = String(font);
    if (['system-ui', 'monospace', 'serif'].includes(name)) return name;
    return `${name.includes(' ') ? `"${name}"` : name}, ${FALLBACKS[name] ?? 'sans-serif'}`;
};

export function fontCss(id: string, values: Values) {
    if (id === 'font-pairing')
        return [
            cssFile('heading', [
                `font-family: ${family(values.heading)};`,
                `font-size: ${Number(values.headingSize)}px;`,
            ]),
            cssFile('body', [
                `font-family: ${family(values.body)};`,
                `font-size: ${Number(values.bodySize)}px;`,
            ]),
        ].join('\n');
    return cssFile('text', [
        `font-size: ${Number(values.size)}px;`,
        `color: ${String(values.foreground)};`,
        `background: ${String(values.background)};`,
    ]);
}

export const svgReport = (facts: SvgFacts) =>
    [
        `Size: ${facts.size}`,
        `viewBox: ${facts.viewBox}`,
        `File: ${facts.bytes.toLocaleString('en')} bytes`,
        `Colours: ${facts.colors.join(', ') || 'none set'}`,
        '',
        'Elements',
        ...facts.elements.map(([tag, count]) => `${tag}: ${count}`),
        ...(facts.warnings.length ? ['', 'Worth knowing', ...facts.warnings] : []),
        '',
    ].join('\n');

export const LEVELS = [
    { label: 'AA text', needs: 4.5 },
    { label: 'AAA text', needs: 7 },
    { label: 'AA large text', needs: 3 },
    { label: 'AAA large text', needs: 4.5 },
    { label: 'UI', needs: 3 },
];

export const shownRatio = (ratio: number) => (Math.floor(ratio * 100) / 100).toFixed(2);

export function contrastAdvice(text: string, background: string, ratio: number) {
    if (ratio >= 7) return { note: 'Passes AAA for body text.' };
    const needs = ratio >= 4.5 ? 7 : 4.5;
    const color = nearestPassing(text, background, needs);
    return {
        note: `${ratio >= 4.5 ? 'Passes AA' : 'Fails AA'} for body text. ${needs === 7 ? 'AAA' : 'AA'} needs ${needs} : 1.`,
        color,
    };
}

export const contrastReport = (text: string, background: string, ratio: number) =>
    [
        `Text: ${text}`,
        `Background: ${background}`,
        `Contrast: ${shownRatio(ratio)} : 1`,
        '',
        ...LEVELS.map(
            ({ label, needs }) => `${label} (${needs} : 1): ${ratio >= needs ? 'passes' : 'fails'}`,
        ),
        '',
    ].join('\n');

console.assert(shownRatio(4.499) === '4.49', 'a ratio is never rounded up to a pass');
console.assert(
    contrastAdvice('#777777', '#ffffff', 4.47).color !== undefined,
    'a failing pair gets a colour that passes',
);

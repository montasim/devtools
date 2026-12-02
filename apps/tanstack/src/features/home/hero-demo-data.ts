import type { IconSvgElement } from '@hugeicons/react';

import { escapeHtml, formatJson, highlightJson, type Json } from '@/features/json/engine';
import { TOOLS, type ToolId } from '@/features/json/tasks/registry';

export interface HeroScene {
    tool: ToolId;
    /** The tool's name on its tab. */
    label: string;
    icon: IconSvgElement;
    /** What it does to the input, shown over the result ("Format", "Encode"…). */
    task: string;
    /** What gets "pasted", one line. */
    input: string;
    /** The result, one entry per line. */
    lines: string[];
    /** Colours one line (safe HTML: everything is escaped before tok-* spans go in). */
    line: (l: string) => string;
    /** The badge once the result is in. */
    status: string;
}

/** "key: value" lines with the key coloured. */
const keyed = (l: string) => {
    const m = l.match(/^(\s*)([^:]+):(\s.*)?$/);
    return m
        ? `${m[1]}<span class="tok-key">${escapeHtml(m[2])}</span><span class="tok-punc">:</span>${escapeHtml(m[3] ?? '')}`
        : escapeHtml(l);
};
const chunk = (s: string, n: number) => s.match(new RegExp(`.{1,${n}}`, 'g')) ?? [s];
const scene = (tool: ToolId, rest: Omit<HeroScene, 'tool' | 'label' | 'icon'>): HeroScene => ({
    tool,
    label: TOOLS[tool].name,
    icon: TOOLS[tool].icon,
    ...rest,
});

const JSON_IN = '{"order":{"id":"ORD-10482","total":129.5,"paid":true,"coupon":null}}';
const TEXT_IN = 'Hello, DevTools! Runs right in your browser.';
// Fixed so the demo reads the same for everyone (and on the server)
const EPOCH = 1796184000;

/** The tools the hero walks through, one scene each. */
export const HERO_SCENES: HeroScene[] = [
    scene('json', {
        task: 'Format',
        input: JSON_IN,
        lines: formatJson(JSON.parse(JSON_IN) as Json, 2).split('\n'),
        line: highlightJson,
        status: 'Valid JSON',
    }),
    scene('base64', {
        task: 'Encode',
        input: TEXT_IN,
        lines: chunk(btoa(TEXT_IN), 48),
        line: (l) => `<span class="tok-str">${escapeHtml(l)}</span>`,
        status: `${TEXT_IN.length} → ${btoa(TEXT_IN).length} chars`,
    }),
    scene('hash', {
        task: 'SHA-256',
        input: 'hello',
        lines: [
            'SHA-256:',
            '  2cf24dba5fb0a30e26e83b2ac5b9e29e',
            '  1b161e5c1fa7425e73043362938b9824',
            'SHA-1:',
            '  aaf4c61ddcc5e8a2dabede0f3b482cd9aea9434d',
        ],
        line: (l) => (l.endsWith(':') ? keyed(l) : `<span class="tok-num">${escapeHtml(l)}</span>`),
        status: 'Hashed locally',
    }),
    scene('cron', {
        task: 'Explain',
        input: '*/15 9-17 * * 1-5',
        lines: [
            'Every 15 minutes',
            'between 09:00 and 17:59',
            'Monday to Friday',
            '',
            'Next runs: 09:00 · 09:15 · 09:30',
        ],
        line: (l) =>
            l.startsWith('Next')
                ? `<span class="tok-punc">${escapeHtml(l)}</span>`
                : `<span class="tok-key">${escapeHtml(l)}</span>`,
        status: '36 runs a day',
    }),
    scene('timestamp', {
        task: 'Convert',
        input: String(EPOCH),
        lines: [
            `ISO 8601: ${new Date(EPOCH * 1000).toISOString()}`,
            `UTC: ${new Date(EPOCH * 1000).toUTCString()}`,
            `Milliseconds: ${EPOCH * 1000}`,
            'Unit: seconds',
        ],
        line: keyed,
        status: 'Unix seconds',
    }),
];

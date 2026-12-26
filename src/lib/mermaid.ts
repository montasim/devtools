import type { Mermaid } from 'mermaid';

import { c4Margin, fixPlacement, withKnownKeyword } from '@/lib/mermaid-fixes';

export type Diagram = { svg: string; width: number; height: number; type: string };

export const DIAGRAM_THEMES = ['default', 'neutral', 'forest', 'dark'] as const;
const LIMIT = 50_000;
const LOCKED = [
    'secure',
    'securityLevel',
    'startOnLoad',
    'maxTextSize',
    'suppressErrorRendering',
    'maxEdges',
    'htmlLabels',
];

let loader: Promise<Mermaid> | undefined;
let queue: Promise<unknown> = Promise.resolve();
let count = 0;

function sized(svg: string, type: string, dark: boolean): Diagram {
    const root = new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement;
    const [, , boxWidth = 0, boxHeight = 0] = (root.getAttribute('viewBox') ?? '')
        .trim()
        .split(/[\s,]+/)
        .map(Number);
    const width = Math.ceil(boxWidth || Number.parseFloat(root.getAttribute('width') ?? '') || 300);
    const height = Math.ceil(
        boxHeight || Number.parseFloat(root.getAttribute('height') ?? '') || 150,
    );
    root.setAttribute('width', String(width));
    root.setAttribute('height', String(height));
    root.style.removeProperty('max-width');
    fixPlacement(root, type, dark);
    return { svg: new XMLSerializer().serializeToString(root), width, height, type };
}

export function withDirection(source: string, direction: string) {
    if (!['LR', 'TB', 'RL', 'BT'].includes(direction)) return source;
    return source
        .replace(/^(\s*(?:flowchart|graph))[ \t]+(?:LR|TB|TD|RL|BT)\b/m, `$1 ${direction}`)
        .replace(/^(\s*(?:flowchart|graph))[ \t]*$/m, `$1 ${direction}`);
}

export const plainSource = (source: string) =>
    source
        .replace(/^\s*---[ \t]*\r?\n[\s\S]*?\r?\n---[ \t]*(?:\r?\n|$)/, '')
        .replace(/%%\{[\s\S]*?\}%%/g, '');

export function errorText(error: unknown, source: string) {
    const lines = (error instanceof Error ? error.message : String(error))
        .split('\n')
        .filter((line) => line.trim());
    const at = Number(/line (\d+)/i.exec(lines[0] ?? '')?.[1]);
    const line = at ? Math.min(at, source.trimEnd().split('\n').length) : 0;
    return {
        title: line ? `Line ${line} can’t be read` : 'This diagram can’t be drawn',
        detail:
            lines
                .filter((text) => !/^Expecting |^Parse error|^Lexical error|^-+\^/.test(text))
                .slice(0, 2)
                .join(' ') || 'Check the first line: it names the kind, such as flowchart LR.',
    };
}

function hideReactFromJson() {
    Object.defineProperty(document.documentElement, 'toJSON', {
        value: () => undefined,
        configurable: true,
    });
}

const labelStyle = (paper: string) => `
.edgeLabel rect, .edgeLabel .label rect, .edgeLabel .background { fill: ${paper}; opacity: 1; }
.edgeLabel text, .c4-relation { paint-order: stroke; stroke: ${paper}; stroke-width: 5px; stroke-linejoin: round; }
.usecase-element .label text { text-anchor: middle; }`;

async function draw(source: string, theme: string) {
    const dark = theme === 'dark';
    const paper = dark ? '#1f2020' : '#ffffff';
    const clean = withKnownKeyword(plainSource(source));
    loader ??= import('mermaid').then((module) => module.default);
    loader.catch(() => {
        loader = undefined;
    });
    const mermaid = await loader;
    hideReactFromJson();
    mermaid.initialize({
        startOnLoad: false,
        securityLevel: 'strict',
        htmlLabels: false,
        suppressErrorRendering: true,
        theme: theme as 'default',
        themeVariables: { edgeLabelBackground: paper },
        themeCSS: labelStyle(paper),
        c4: { c4ShapeMargin: c4Margin(clean) },
        secure: LOCKED,
        maxTextSize: LIMIT,
    });
    const parsed = await mermaid.parse(clean);
    const { svg } = await mermaid.render(`mermaid-${++count}`, clean);
    return sized(svg, parsed ? parsed.diagramType : 'diagram', dark);
}

export function renderDiagram(source: string, theme: string): Promise<Diagram> {
    const pending = queue.then(() => draw(source, theme));
    queue = pending.catch(() => undefined);
    return pending;
}

export const DIAGRAM_LIMIT = LIMIT;

console.assert(
    withDirection('flowchart TD\n A-->B', 'LR') === 'flowchart LR\n A-->B' &&
        withDirection('pie\n "a": 1', 'LR') === 'pie\n "a": 1',
    'the direction changes flowcharts only',
);
console.assert(
    plainSource('---\ntitle: x\n---\nflowchart LR') === 'flowchart LR',
    'front matter and directives are left out',
);

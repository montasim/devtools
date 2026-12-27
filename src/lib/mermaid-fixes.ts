const NEW_KEYWORD =
    /^((?:[ \t]*(?:%%.*)?\r?\n)*[ \t]*)(swimlane|treeView|usecase|wardley|cynefin|radar|venn|railroad(?:-(?:ebnf|abnf|peg))?)(?=[\s:;]|$)/;
const LABEL_FONT = '12px "Open Sans", sans-serif';
const C4_MARGIN = { least: 50, most: 150 };

export const withKnownKeyword = (source: string) => source.replace(NEW_KEYWORD, '$1$2-beta');

let pen: CanvasRenderingContext2D | null | undefined;

function labelWidth(text: string) {
    pen ??= document.createElement('canvas').getContext('2d');
    if (!pen) return text.length * 6;
    pen.font = LABEL_FONT;
    return pen.measureText(text).width;
}

const widest = (texts: string[]) => Math.max(0, ...texts.map(labelWidth));

export function c4Margin(source: string) {
    if (!/^\s*(?:%%.*\s+)*C4/.test(source)) return C4_MARGIN.least;
    const labels = [...source.matchAll(/^[ \t]*(?:Bi)?Rel\w*\((.*)\)/gm)].flatMap(
        ([, inside = '']) =>
            [...inside.matchAll(/"([^"]*)"/g)]
                .slice(0, 2)
                .flatMap(([, label = '']) => label.split(/<br\s*\/?>/i)),
    );
    return Math.min(C4_MARGIN.most, Math.max(C4_MARGIN.least, Math.ceil(widest(labels) / 2) + 15));
}

function moveLeft(text: Element, by: number) {
    text.setAttribute('x', String(Number(text.getAttribute('x')) - by));
    text.setAttribute('class', 'c4-relation');
}

function centerC4Labels(root: Element) {
    for (const arrow of root.querySelectorAll('[marker-start], [marker-end]')) {
        const labels: Element[] = [];
        const kinds: Element[] = [];
        let next = arrow.nextElementSibling;
        while (next?.tagName === 'text') {
            (next.getAttribute('font-style') === 'italic' ? kinds : labels).push(next);
            next = next.nextElementSibling;
        }
        const width = widest(labels.map((label) => label.textContent));
        const kindWidth = widest(kinds.map((kind) => kind.textContent.slice(1, -1)));
        for (const label of labels) moveLeft(label, width / 2);
        for (const kind of kinds) moveLeft(kind, Math.max(width, kindWidth) / 2);
    }
}

function lightenC4(root: Element) {
    for (const name of ['fill', 'stroke'])
        for (const node of root.querySelectorAll(`[${name}="#444444"], text[${name}="black"]`))
            node.setAttribute(name, '#cccccc');
}

function centerStates(root: Element) {
    for (const label of root.querySelectorAll(
        '.statediagram-state > rect.label-container + g.label',
    )) {
        const moved = (label.getAttribute('transform') ?? '').replace(
            /translate\([^,]+,/,
            'translate(0,',
        );
        label.setAttribute('transform', moved);
        for (const text of label.querySelectorAll('text'))
            text.setAttribute('text-anchor', 'middle');
    }
}

export function fixPlacement(root: Element, type: string, dark: boolean) {
    if (type === 'c4') {
        centerC4Labels(root);
        if (dark) lightenC4(root);
    }
    if (type.startsWith('state')) centerStates(root);
}

console.assert(
    withKnownKeyword('wardley\ntitle A') === 'wardley-beta\ntitle A' &&
        withKnownKeyword('%% note\n\n  railroad-ebnf\na = b ;') ===
            '%% note\n\n  railroad-ebnf-beta\na = b ;' &&
        withKnownKeyword('usecase-beta\nactor A') === 'usecase-beta\nactor A' &&
        withKnownKeyword('flowchart LR\nradar --> venn') === 'flowchart LR\nradar --> venn',
    'keywords of newer Mermaid versions are understood',
);

import type { PlaygroundCode } from '@/lib/playground/page';

type Node = {
    type: string;
    start?: number | null;
    end?: number | null;
    loc?: { start: { line: number } } | null;
    body?: Node;
};
type Parse = (code: string) => unknown;

const LOOPS = new Set([
    'ForStatement',
    'ForInStatement',
    'ForOfStatement',
    'WhileStatement',
    'DoWhileStatement',
]);

const isNode = (value: unknown): value is Node =>
    typeof value === 'object' && value !== null && typeof (value as Node).type === 'string';

function loopsIn(value: unknown, found: Node[], seen: Set<unknown>) {
    if (typeof value !== 'object' || value === null || seen.has(value)) return;
    seen.add(value);
    if (isNode(value) && LOOPS.has(value.type)) found.push(value);
    Object.values(value).forEach((child) => loopsIn(child, found, seen));
}

export function guardLoops(code: string, parse: Parse) {
    if (!/\b(?:for|while|do)\b/.test(code)) return code;
    let tree: unknown;
    try {
        tree = parse(code);
    } catch {
        return code;
    }
    const loops: Node[] = [];
    loopsIn(tree, loops, new Set());
    const inserts = loops.flatMap(({ body, loc }) => {
        if (typeof body?.start !== 'number' || typeof body.end !== 'number') return [];
        const check = `__devtoolsLoop(${loc?.start.line ?? 0});`;
        return body.type === 'BlockStatement'
            ? [{ at: body.start + 1, order: 0, text: check }]
            : [
                  { at: body.start, order: -body.end, text: `{${check}` },
                  { at: body.end, order: 1, text: '}' },
              ];
    });
    return inserts
        .sort((a, b) => b.at - a.at || b.order - a.order)
        .reduce((text, { at, text: added }) => text.slice(0, at) + added + text.slice(at), code);
}

const INLINE = /(<script\b([^>]*)>)([\s\S]*?)(<\/script\s*>)/gi;

const guardPage = (html: string, parse: Parse) =>
    html.replace(INLINE, (whole, open: string, attributes: string, code: string, close: string) =>
        /\bsrc\s*=/i.test(attributes) ||
        (/\btype\s*=/i.test(attributes) &&
            !/\btype\s*=\s*["']?(?:text\/javascript|module)/i.test(attributes))
            ? whole
            : `${open}${guardLoops(code, parse)}${close}`,
    );

export async function guardedCode(code: PlaygroundCode): Promise<PlaygroundCode> {
    if (!/\b(?:for|while|do)\b/.test(code.html + code.js)) return code;
    const { parsers } = await import('prettier/plugins/babel');
    const parse: Parse = (text) =>
        parsers.babel.parse(text, { originalText: text } as Parameters<
            typeof parsers.babel.parse
        >[1]);
    return { ...code, html: guardPage(code.html, parse), js: guardLoops(code.js, parse) };
}

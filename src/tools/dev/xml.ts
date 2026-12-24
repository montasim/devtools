import { ToolError } from '@/tools/define';

export type XmlNode =
    | { kind: 'text' | 'comment' | 'cdata' | 'pi' | 'doctype'; raw: string }
    | { kind: 'element'; name: string; open: string; attributes: string[]; children: XmlNode[] };

export type XmlDocument = {
    nodes: XmlNode[];
    elements: number;
    attributes: number;
    depth: number;
};

const NAME = '[\\p{L}_:][\\p{L}\\p{N}\\p{M}_:.\\-·]*';
const START = new RegExp(`<(${NAME})`, 'uy');
const CLOSE = new RegExp(`</(${NAME})\\s*>`, 'uy');
const TAG_END = /\s*(\/?)>/y;
const DOCTYPE = /<!DOCTYPE(?:"[^"]*"|'[^']*'|\[[\s\S]*?\]\s*(?=>)|[^>"'[])*>/iy;
const DEEPEST = 1000;
const ATTRIBUTE = new RegExp(`(\\s+)(${NAME})(\\s*=\\s*)("[^"]*"|'[^']*')`, 'uy');
const ENTITY = new RegExp(`&(?!(?:#\\d+|#x[0-9a-fA-F]+|${NAME});)`, 'u');

const from = (pattern: RegExp, text: string, at: number) => {
    pattern.lastIndex = at;
    return pattern.exec(text);
};

export function parseXml(source: string): XmlDocument {
    const text = source.replace(/^\ufeff/, '').trimStart();
    const lead = source.length - text.length;
    const problem = (at: number, message: string): never => {
        const before = source.slice(0, at + lead).split('\n');
        throw new ToolError(
            'Not well-formed XML',
            `Line ${before.length}, column ${(before.at(-1)?.length ?? 0) + 1}: ${message}`,
        );
    };
    const nodes: XmlNode[] = [];
    const stack: { node: Extract<XmlNode, { kind: 'element' }>; at: number }[] = [];
    const customEntities = /<!ENTITY/.test(text);
    let at = 0;
    let elements = 0;
    let attributes = 0;
    let depth = 0;
    let rooted = false;
    const add = (node: XmlNode) => (stack.at(-1)?.node.children ?? nodes).push(node);
    const checkText = (value: string, start: number) => {
        const bad = value.search(ENTITY);
        if (bad >= 0) problem(start + bad, 'a “&” must be written as &amp;.');
        const named = [...value.matchAll(/&([^#;][^;]*);/g)].find(
            ([, name = '']) => !['amp', 'lt', 'gt', 'quot', 'apos'].includes(name),
        );
        if (named && !customEntities)
            problem(start + named.index, `&${named[1]}; isn’t defined in XML.`);
        const control = value.search(/(?![\t\n\r\u007f-\u009f])\p{Cc}|[\ufffe\uffff]/u);
        if (control >= 0) problem(start + control, 'this control character isn’t allowed in XML.');
    };
    const section = (open: string, close: string, kind: 'comment' | 'cdata' | 'pi') => {
        const end = text.indexOf(close, at + open.length);
        if (end < 0) problem(at, `${open} never closes with ${close}.`);
        const raw = text.slice(at, end + close.length);
        if (kind === 'comment' && raw.slice(4, -3).includes('--'))
            problem(at, 'a comment can’t contain “--”.');
        if (kind === 'cdata' && !stack.length)
            problem(at, 'CDATA must be inside the root element.');
        if (kind === 'pi' && /^<\?xml\s/i.test(raw) && at > 0)
            problem(at, 'the XML declaration must be the very first thing.');
        add({ kind, raw });
        at = end + close.length;
    };
    while (at < text.length) {
        if (text[at] !== '<') {
            const next = text.indexOf('<', at);
            const end = next < 0 ? text.length : next;
            const raw = text.slice(at, end);
            if (!stack.length && raw.trim())
                problem(
                    at + raw.search(/\S/),
                    rooted
                        ? 'there is text after the root element.'
                        : 'there is text before the root element.',
                );
            checkText(raw, at);
            if (raw.includes(']]>')) problem(at + raw.indexOf(']]>'), 'text can’t contain “]]>”.');
            if (stack.length) add({ kind: 'text', raw });
            at = end;
        } else if (text.startsWith('<!--', at)) section('<!--', '-->', 'comment');
        else if (text.startsWith('<![CDATA[', at)) section('<![CDATA[', ']]>', 'cdata');
        else if (text.startsWith('<?', at)) section('<?', '?>', 'pi');
        else if (/^<!DOCTYPE/i.test(text.slice(at, at + 9))) {
            const found = from(DOCTYPE, text, at)?.[0];
            if (!found || rooted || stack.length)
                problem(at, 'the DOCTYPE must be complete and come before the root element.');
            add({ kind: 'doctype', raw: found ?? '' });
            at += found?.length ?? 1;
        } else if (text.startsWith('</', at)) {
            const close = from(CLOSE, text, at);
            const name = close?.[1] ?? '';
            if (!close) problem(at, 'this closing tag isn’t complete.');
            const top = stack.pop();
            if (!top) problem(at, `</${name}> closes nothing.`);
            if (top && top.node.name !== name)
                problem(
                    at,
                    `</${name}> can’t close <${top.node.name}>, opened on line ${source.slice(0, top.at + lead).split('\n').length}.`,
                );
            at += close?.[0].length ?? 1;
        } else {
            const start = from(START, text, at);
            const name = start?.[1] ?? '';
            if (!start) problem(at, 'a “<” must start a tag; in text write &lt;.');
            if (!stack.length && rooted)
                problem(at, `<${name}> is a second root; XML has exactly one.`);
            const opened = at;
            at += start?.[0].length ?? 1;
            const found: string[] = [];
            const seen = new Set<string>();
            for (;;) {
                const attribute = from(ATTRIBUTE, text, at);
                if (!attribute) break;
                const [whole, space = '', key = '', equals = '', value = ''] = attribute;
                if (seen.has(key))
                    problem(at + space.length, `<${name}> has the attribute ${key} twice.`);
                seen.add(key);
                const inside = at + space.length + key.length + equals.length + 1;
                if (value.includes('<'))
                    problem(inside, 'an attribute can’t contain “<”; write &lt;.');
                checkText(value.slice(1, -1), inside);
                found.push(`${key}=${value}`);
                at += whole.length;
            }
            const end = from(TAG_END, text, at);
            if (!end)
                problem(
                    at,
                    `<${name}> isn’t complete: attributes need a space before them, “=” and quotes.`,
                );
            at += end?.[0].length ?? 1;
            elements += 1;
            attributes += found.length;
            rooted = true;
            const node = {
                kind: 'element' as const,
                name,
                open: `<${[name, ...found].join(' ')}`,
                attributes: found,
                children: [],
            };
            add(node);
            depth = Math.max(depth, stack.length + 1);
            if (depth > DEEPEST) problem(opened, `over ${DEEPEST} elements are nested here.`);
            if (!end?.[1]) stack.push({ node, at: opened });
        }
    }
    const left = stack.at(-1);
    if (left) problem(left.at, `<${left.node.name}> is never closed.`);
    if (!rooted) problem(0, 'there is no root element.');
    return { nodes, elements, attributes, depth };
}

function verbatim(node: XmlNode): string {
    if (node.kind !== 'element') return node.raw;
    return node.children.length
        ? `${node.open}>${node.children.map(verbatim).join('')}</${node.name}>`
        : `${node.open}/>`;
}

export function formatXml(source: string, unit: string) {
    const write = (node: XmlNode, level: number): string[] => {
        const pad = unit.repeat(level);
        if (node.kind !== 'element') return node.raw.trim() ? [pad + node.raw.trim()] : [];
        const mixed = node.children.some(
            (child) => child.kind === 'cdata' || (child.kind === 'text' && child.raw.trim()),
        );
        const keep = node.attributes.some((item) => /^xml:space=["']preserve["']$/.test(item));
        if (keep || !node.children.length) return [pad + verbatim(node)];
        if (mixed) {
            const only = node.children.every((child) => child.kind === 'text');
            const text = node.children.map(verbatim).join('');
            return [`${pad}${node.open}>${only ? text.trim() : text}</${node.name}>`];
        }
        const inside = node.children.flatMap((child) => write(child, level + 1));
        return inside.length
            ? [`${pad}${node.open}>`, ...inside, `${pad}</${node.name}>`]
            : [`${pad}${node.open}/>`];
    };
    return parseXml(source)
        .nodes.flatMap((node) => write(node, 0))
        .join('\n');
}

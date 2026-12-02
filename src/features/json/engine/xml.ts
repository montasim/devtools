/**
 * A small, dependency-free XML engine (works on the server and in the browser — no DOMParser):
 * parse with exact line/column errors, format, minify, convert to JSON (the old XML tool's "Parser"
 * shape: `@attributes`, `#text`, repeated elements as arrays), stats for Validate, and the line of
 * every converted path so Compare can mark differences in the editors.
 */
import type { Indent, Json, JsonObject } from './types';
import { escapeHtml } from './types';
import type { ParseError } from './parse';

// ---------- Model ----------
export interface XmlAttribute {
    name: string;
    /** As written (entities kept), for formatting. */
    raw: string;
    /** Entities decoded, for conversion. */
    value: string;
    line: number;
}
export interface XmlElement {
    type: 'element';
    name: string;
    attrs: XmlAttribute[];
    children: XmlNode[];
    /** Written as <a/> (kept when formatting). */
    selfClosing: boolean;
    line: number;
}
export type XmlNode =
    | XmlElement
    | { type: 'text'; raw: string; value: string; line: number }
    | { type: 'cdata'; value: string; line: number }
    | { type: 'comment'; value: string; line: number }
    | { type: 'pi'; value: string; line: number }
    | { type: 'doctype'; value: string; line: number };

export interface XmlDocument {
    /** Declaration, comments and doctype before the root element. */
    before: XmlNode[];
    root: XmlElement;
    /** Comments after the root element. */
    after: XmlNode[];
}

export type XmlParseResult =
    | { ok: true; doc: XmlDocument }
    | { ok: false; empty: true }
    | { ok: false; empty: false; error: ParseError };

// ---------- Parser ----------
const NAME_START = /[A-Za-z_:À-￿]/;
const NAME_CHAR = /[\w.:\-·À-￿]/;
const ENTITIES: Record<string, string> = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" };

class XmlSyntaxError extends Error {
    constructor(
        message: string,
        readonly line: number,
        readonly col: number,
        readonly hint: string,
    ) {
        super(message);
    }
}

function decodeEntities(raw: string, at: () => [number, number]): string {
    return raw.replace(/&([^;\s&<]*);?/g, (m, ref: string) => {
        if (!m.endsWith(';')) {
            const [line, col] = at();
            throw new XmlSyntaxError(
                'A “&” starts an entity that never ends',
                line,
                col,
                'Write a plain “&” as &amp; (and “<” as &lt;).',
            );
        }
        if (ref.startsWith('#x')) return String.fromCodePoint(parseInt(ref.slice(2), 16));
        if (ref.startsWith('#')) return String.fromCodePoint(parseInt(ref.slice(1), 10));
        if (ref in ENTITIES) return ENTITIES[ref];
        const [line, col] = at();
        throw new XmlSyntaxError(
            `Unknown entity &${ref};`,
            line,
            col,
            'XML only knows &lt; &gt; &amp; &quot; &apos; and numeric ones like &#169;.',
        );
    });
}

class Parser {
    private i = 0;
    private line = 1;
    private col = 1;

    constructor(private readonly s: string) {}

    private fail(message: string, hint: string, line = this.line, col = this.col): never {
        throw new XmlSyntaxError(message, line, col, hint);
    }
    private peek(n = 0) {
        return this.s[this.i + n];
    }
    private startsWith(t: string) {
        return this.s.startsWith(t, this.i);
    }
    private advance(n = 1) {
        for (let k = 0; k < n && this.i < this.s.length; k++) {
            if (this.s[this.i] === '\n') {
                this.line++;
                this.col = 1;
            } else this.col++;
            this.i++;
        }
    }
    private skipSpace() {
        while (this.i < this.s.length && /\s/.test(this.s[this.i])) this.advance();
    }
    /** Read up to (not including) `end`; fails with `what` if it never comes. */
    private until(end: string, what: string, hint: string) {
        const start = this.i;
        const [line, col] = [this.line, this.col];
        const at = this.s.indexOf(end, this.i);
        if (at < 0) this.fail(`${what} is never closed`, hint, line, col);
        this.advance(at - this.i);
        const out = this.s.slice(start, at);
        this.advance(end.length);
        return out;
    }
    private name(what: string) {
        if (!this.peek() || !NAME_START.test(this.peek()))
            this.fail(
                `Expected ${what} here`,
                'Names start with a letter or “_” and contain no spaces, e.g. <order-item>.',
            );
        const start = this.i;
        while (this.i < this.s.length && NAME_CHAR.test(this.s[this.i])) this.advance();
        return this.s.slice(start, this.i);
    }

    parse(): XmlDocument {
        if (this.s.charCodeAt(0) === 0xfeff) this.advance(); // byte-order mark
        const before: XmlNode[] = [];
        const after: XmlNode[] = [];
        let root: XmlElement | null = null;
        for (;;) {
            this.skipSpace();
            if (this.i >= this.s.length) break;
            if (!this.startsWith('<')) {
                if (root)
                    this.fail(
                        'Text after the root element',
                        'Everything must be inside one root element, e.g. <root>…</root>.',
                    );
                this.fail(
                    'Text before the root element',
                    'An XML document starts with a tag (or <?xml …?>), not with text.',
                );
            }
            const node = this.node(0);
            if (node.type === 'element') {
                if (root)
                    this.fail(
                        `A second root element <${node.name}>`,
                        'XML allows exactly one root element — wrap them all in one, e.g. <items>…</items>.',
                        node.line,
                        1,
                    );
                root = node;
            } else (root ? after : before).push(node);
        }
        if (!root)
            this.fail('There is no root element', 'Add at least one element, e.g. <root></root>.');
        return { before, root, after };
    }

    private node(depth: number): XmlNode {
        const line = this.line;
        if (this.startsWith('<!--')) {
            this.advance(4);
            return {
                type: 'comment',
                value: this.until('-->', 'A comment <!--', 'End comments with -->.'),
                line,
            };
        }
        if (this.startsWith('<![CDATA[')) {
            this.advance(9);
            return {
                type: 'cdata',
                value: this.until(']]>', 'A CDATA section', 'End CDATA sections with ]]>.'),
                line,
            };
        }
        if (this.startsWith('<?')) {
            this.advance(2);
            return {
                type: 'pi',
                value: this.until(
                    '?>',
                    'A declaration <?',
                    'End declarations with ?>, e.g. <?xml version="1.0"?>.',
                ).trim(),
                line,
            };
        }
        if (this.startsWith('<!DOCTYPE') || this.startsWith('<!doctype')) {
            this.advance(9);
            return {
                type: 'doctype',
                value: this.until('>', 'A <!DOCTYPE', 'End the doctype with >.').trim(),
                line,
            };
        }
        if (this.startsWith('</'))
            this.fail(
                'A closing tag without an opening tag',
                'Every </tag> needs a matching <tag> before it.',
            );
        return this.element(depth);
    }

    private element(depth: number): XmlElement {
        const line = this.line;
        this.advance(); // <
        const name = this.name('a tag name after “<”');
        const attrs: XmlAttribute[] = [];
        for (;;) {
            const hadSpace = /\s/.test(this.peek() ?? '');
            this.skipSpace();
            const c = this.peek();
            if (c === undefined)
                this.fail(
                    `The tag <${name}> is never closed`,
                    'Finish the tag with > (or /> for an empty element).',
                    line,
                    1,
                );
            if (c === '>' || this.startsWith('/>')) break;
            if (!hadSpace)
                this.fail(
                    'Missing space between attributes',
                    'Separate attributes with a space: <a x="1" y="2">.',
                );
            const aLine = this.line;
            const aCol = this.col;
            const an = this.name('an attribute name');
            if (attrs.some((a) => a.name === an))
                this.fail(
                    `The attribute “${an}” appears twice`,
                    'Each attribute can appear only once per element.',
                    aLine,
                    aCol,
                );
            this.skipSpace();
            if (this.peek() !== '=')
                this.fail(
                    `The attribute “${an}” has no value`,
                    'Attributes need a quoted value: name="value".',
                );
            this.advance();
            this.skipSpace();
            const q = this.peek();
            if (q !== '"' && q !== "'")
                this.fail(
                    `The value of “${an}” must be in quotes`,
                    'Write name="value" — quotes are required in XML.',
                );
            this.advance();
            const vLine = this.line;
            const vCol = this.col;
            const raw = this.until(q, `The value of “${an}”`, `Close the value with ${q}.`);
            if (raw.includes('<'))
                this.fail(
                    `A “<” inside the value of “${an}”`,
                    'Write it as &lt; inside attribute values.',
                    vLine,
                    vCol,
                );
            attrs.push({
                name: an,
                raw,
                value: decodeEntities(raw, () => [vLine, vCol]),
                line: aLine,
            });
        }
        if (this.startsWith('/>')) {
            this.advance(2);
            return { type: 'element', name, attrs, children: [], selfClosing: true, line };
        }
        this.advance(); // >
        const children: XmlNode[] = [];
        for (;;) {
            if (this.i >= this.s.length)
                this.fail(
                    `<${name}> is never closed`,
                    `Add </${name}> to close the element opened on line ${line}.`,
                    line,
                    1,
                );
            if (this.startsWith('</')) {
                const cLine = this.line;
                const cCol = this.col;
                this.advance(2);
                const close = this.name('a tag name after “</”');
                this.skipSpace();
                if (this.peek() !== '>')
                    this.fail(`The closing tag </${close}> is not finished`, 'End it with >.');
                this.advance();
                if (close !== name)
                    this.fail(
                        `Expected </${name}> but found </${close}>`,
                        `Tags must close in order: <${name}> (line ${line}) is still open.`,
                        cLine,
                        cCol,
                    );
                return { type: 'element', name, attrs, children, selfClosing: false, line };
            }
            if (this.startsWith('<')) {
                children.push(this.node(depth + 1));
                continue;
            }
            const tLine = this.line;
            const tCol = this.col;
            const start = this.i;
            while (this.i < this.s.length && this.s[this.i] !== '<') this.advance();
            const raw = this.s.slice(start, this.i);
            children.push({
                type: 'text',
                raw,
                value: decodeEntities(raw, () => [tLine, tCol]),
                line: tLine,
            });
        }
    }
}

/** Parse XML text. Never throws: errors come back with line, column and a plain-language hint. */
export function parseXml(text: string): XmlParseResult {
    if (!text.trim()) return { ok: false, empty: true };
    try {
        return { ok: true, doc: new Parser(text).parse() };
    } catch (e) {
        if (e instanceof XmlSyntaxError)
            return {
                ok: false,
                empty: false,
                error: { line: e.line, col: e.col, message: e.message, hint: e.hint },
            };
        return {
            ok: false,
            empty: false,
            error: {
                line: 1,
                col: 1,
                message: (e as Error).message,
                hint: 'Check the XML around the start of the document.',
            },
        };
    }
}

// ---------- Writing ----------
const pad = (indent: Indent, depth: number) =>
    (indent === 'tab' ? '\t' : ' '.repeat(indent)).repeat(depth);

const attrText = (a: XmlAttribute) =>
    a.raw.includes('"') ? ` ${a.name}='${a.raw}'` : ` ${a.name}="${a.raw}"`;
const openTag = (el: XmlElement) => `<${el.name}${el.attrs.map(attrText).join('')}`;

function leaf(node: Exclude<XmlNode, XmlElement>, trim: boolean): string {
    switch (node.type) {
        case 'text':
            return trim ? node.raw.trim() : node.raw;
        case 'cdata':
            return `<![CDATA[${node.value}]]>`;
        case 'comment':
            return `<!--${node.value}-->`;
        case 'pi':
            return `<?${node.value}?>`;
        case 'doctype':
            return `<!DOCTYPE ${node.value}>`;
    }
}

/** Whitespace between tags carries no meaning for formatting. */
const meaningful = (nodes: XmlNode[]) =>
    nodes.filter((n) => n.type !== 'text' || n.raw.trim() !== '');

function writeElement(el: XmlElement, indent: Indent, depth: number): string {
    const p = pad(indent, depth);
    const kids = meaningful(el.children);
    if (!kids.length)
        return el.selfClosing ? `${p}${openTag(el)} />` : `${p}${openTag(el)}></${el.name}>`;
    // Text-only content stays on one line: <title>Dune</title>
    if (kids.every((k) => k.type === 'text' || k.type === 'cdata') && kids.length === 1)
        return `${p}${openTag(el)}>${leaf(kids[0] as Exclude<XmlNode, XmlElement>, true)}</${el.name}>`;
    const inner = kids.map((k) =>
        k.type === 'element'
            ? writeElement(k, indent, depth + 1)
            : pad(indent, depth + 1) + leaf(k, true),
    );
    return `${p}${openTag(el)}>\n${inner.join('\n')}\n${p}</${el.name}>`;
}

/** Pretty-print with the chosen indent (one element per line; short text stays inline). */
export function formatXml(doc: XmlDocument, indent: Indent = 2): string {
    return [
        ...doc.before.map((n) => leaf(n as Exclude<XmlNode, XmlElement>, true)),
        writeElement(doc.root, indent, 0),
        ...doc.after.map((n) => leaf(n as Exclude<XmlNode, XmlElement>, true)),
    ].join('\n');
}

function minElement(el: XmlElement): string {
    const kids = meaningful(el.children);
    if (!kids.length) return el.selfClosing ? `${openTag(el)}/>` : `${openTag(el)}></${el.name}>`;
    return `${openTag(el)}>${kids.map((k) => (k.type === 'element' ? minElement(k) : leaf(k, false))).join('')}</${el.name}>`;
}

/** Smallest equivalent text: whitespace between tags removed (text and comments are kept). */
export function minifyXml(doc: XmlDocument): string {
    return [...doc.before, doc.root, ...doc.after]
        .map((n) => (n.type === 'element' ? minElement(n) : leaf(n, false)))
        .join('');
}

// ---------- To JSON (the old XML tool's Parser shape) ----------
function elementValue(el: XmlElement): Json {
    const obj: JsonObject = {};
    if (el.attrs.length)
        obj['@attributes'] = Object.fromEntries(el.attrs.map((a) => [a.name, a.value]));
    const text = el.children
        .filter((c) => c.type === 'text' || c.type === 'cdata')
        .map((c) => c.value)
        .join('')
        .trim();
    const elements = el.children.filter((c): c is XmlElement => c.type === 'element');
    if (text && !elements.length && !el.attrs.length) return text;
    if (text) obj['#text'] = text;
    for (const child of elements) {
        const v = elementValue(child);
        const prev = obj[child.name];
        // An element's own value is never an array, so an array here means "already repeated"
        if (prev === undefined) obj[child.name] = v;
        else if (Array.isArray(prev)) prev.push(v);
        else obj[child.name] = [prev, v];
    }
    return obj;
}

/** XML as JSON: { root: { "@attributes": {…}, child: …, "#text": … } } — repeated elements become arrays. */
export function xmlToJson(doc: XmlDocument): JsonObject {
    return { [doc.root.name]: elementValue(doc.root) };
}

/**
 * The editor line of every path in {@link xmlToJson}'s output (`$.catalog.book[1].title`,
 * `$.book["@attributes"]`-style keys are written as `.@attributes.id`, matching the JSON diff).
 */
export function xmlPathLines(doc: XmlDocument): Map<string, number> {
    const lines = new Map<string, number>();
    const walk = (el: XmlElement, path: string) => {
        lines.set(path, el.line);
        if (el.attrs.length) {
            lines.set(`${path}.@attributes`, el.line);
            for (const a of el.attrs) lines.set(`${path}.@attributes.${a.name}`, a.line);
        }
        const firstText = el.children.find(
            (c) => (c.type === 'text' || c.type === 'cdata') && c.value.trim(),
        );
        if (firstText) lines.set(`${path}.#text`, firstText.line);
        const elements = el.children.filter((c): c is XmlElement => c.type === 'element');
        const seen = new Map<string, number>();
        for (const child of elements) {
            const count = elements.filter((e) => e.name === child.name).length;
            const i = seen.get(child.name) ?? 0;
            seen.set(child.name, i + 1);
            walk(child, count > 1 ? `${path}.${child.name}[${i}]` : `${path}.${child.name}`);
        }
    };
    walk(doc.root, `$.${doc.root.name}`);
    return lines;
}

// ---------- Stats (Validate) ----------
export interface XmlStats {
    root: string;
    elements: number;
    attributes: number;
    depth: number;
    comments: number;
    hasDeclaration: boolean;
}

export function xmlStats(doc: XmlDocument): XmlStats {
    let elements = 0;
    let attributes = 0;
    let depth = 0;
    let comments = [...doc.before, ...doc.after].filter((n) => n.type === 'comment').length;
    const walk = (el: XmlElement, d: number) => {
        elements++;
        attributes += el.attrs.length;
        depth = Math.max(depth, d);
        for (const c of el.children) {
            if (c.type === 'element') walk(c, d + 1);
            else if (c.type === 'comment') comments++;
        }
    };
    walk(doc.root, 1);
    return {
        root: doc.root.name,
        elements,
        attributes,
        depth,
        comments,
        hasDeclaration: doc.before.some((n) => n.type === 'pi' && n.value.startsWith('xml')),
    };
}

// ---------- Colouring (line-safe: no span crosses a line break) ----------
/** Tag names, attribute names and values, comments and declarations, using the tok-* classes. */
export function highlightXml(text: string): string {
    return text
        .split('\n')
        .map((line) =>
            escapeHtml(line)
                .replace(/(&lt;!--.*?--&gt;)/g, '<span class="tok-punc">$1</span>')
                .replace(/(&lt;\?[\s\S]*?\?&gt;)/g, '<span class="tok-punc">$1</span>')
                .replace(/(&lt;\/?)([\w.:-]+)/g, '$1<span class="tok-key">$2</span>')
                .replace(
                    /([\w.:-]+)(=)(&quot;.*?&quot;|&#39;.*?&#39;)/g,
                    '<span class="tok-bool">$1</span>$2<span class="tok-str">$3</span>',
                ),
        )
        .join('\n');
}

/*
 * The HTML engine: format (js-beautify), minify and check. Works without a browser, so shared
 * results render on the server too. The checker reads tags the way a browser does: void elements
 * never close, <p> and <li> close themselves, and script, style, pre and textarea are raw text.
 */
import beautify from 'js-beautify';

const VOID = new Set(
    'area base br col embed hr img input link meta param source track wbr'.split(' '),
);
const RAW = new Set(['script', 'style', 'textarea', 'pre', 'title']);
/** Elements whose end tag may be left out. */
const OPTIONAL_END = new Set(
    'p li dt dd option optgroup tr td th thead tbody tfoot colgroup caption rb rt rp html head body'.split(
        ' ',
    ),
);
/** Block-level: whitespace next to these never shows, and opening one closes an open <p>. */
const BLOCK = new Set(
    'address article aside blockquote body dd details dialog div dl dt fieldset figcaption figure footer form h1 h2 h3 h4 h5 h6 head header hr html li link main menu meta nav ol option p pre section script style table tbody td tfoot th thead title tr ul br'.split(
        ' ',
    ),
);
const DEPRECATED = new Set('acronym big center font frame frameset marquee strike tt'.split(' '));

type Token =
    | { type: 'text'; text: string; at: number }
    | { type: 'comment'; text: string; at: number; closed: boolean }
    | { type: 'doctype'; text: string; at: number }
    | {
          type: 'open';
          name: string;
          text: string;
          at: number;
          attrs: { name: string; value: string | null; at: number }[];
          selfClosing: boolean;
      }
    | { type: 'close'; name: string; text: string; at: number }
    /** The contents of script / style / pre / textarea, untouched. */
    | { type: 'raw'; text: string; at: number };

/** Split a page into tags, text and comments. Never throws: anything odd is read as text. */
function tokenize(html: string): Token[] {
    const out: Token[] = [];
    let i = 0;
    let text = '';
    let textAt = 0;
    const flush = () => {
        if (text) out.push({ type: 'text', text, at: textAt });
        text = '';
    };
    while (i < html.length) {
        if (html.startsWith('<!--', i)) {
            flush();
            const end = html.indexOf('-->', i + 4);
            const stop = end < 0 ? html.length : end + 3;
            out.push({ type: 'comment', text: html.slice(i, stop), at: i, closed: end >= 0 });
            i = stop;
            continue;
        }
        if (/^<![a-z]/i.test(html.slice(i, i + 3))) {
            flush();
            const end = html.indexOf('>', i);
            const stop = end < 0 ? html.length : end + 1;
            out.push({ type: 'doctype', text: html.slice(i, stop), at: i });
            i = stop;
            continue;
        }
        const tag = /^<(\/?)([a-zA-Z][\w:-]*)/.exec(html.slice(i, i + 64));
        if (tag) {
            flush();
            // Find the tag's end, skipping > inside quoted attribute values
            let j = i + tag[0].length;
            let quote = '';
            for (; j < html.length; j++) {
                const c = html[j];
                if (quote) {
                    if (c === quote) quote = '';
                } else if (c === '"' || c === "'") quote = c;
                else if (c === '>') break;
            }
            const stop = Math.min(html.length, j + 1);
            const raw = html.slice(i, stop);
            const name = tag[2].toLowerCase();
            if (tag[1]) {
                out.push({ type: 'close', name, text: raw, at: i });
            } else {
                const attrs: { name: string; value: string | null; at: number }[] = [];
                const body = raw.slice(tag[0].length).replace(/\/?>$/, '');
                const re = /([^\s"'>/=]+)(?:\s*=\s*("[^"]*"|'[^']*'|[^\s"'=<>`]+))?/g;
                for (let m = re.exec(body); m; m = re.exec(body))
                    attrs.push({
                        name: m[1].toLowerCase(),
                        value: m[2] === undefined ? null : m[2].replace(/^["']|["']$/g, ''),
                        at: i + tag[0].length + m.index,
                    });
                out.push({
                    type: 'open',
                    name,
                    text: raw,
                    at: i,
                    attrs,
                    selfClosing: /\/>$/.test(raw),
                });
                // Raw text: everything up to the matching end tag
                if (RAW.has(name) && !/\/>$/.test(raw)) {
                    const close = html.toLowerCase().indexOf(`</${name}`, stop);
                    const end = close < 0 ? html.length : close;
                    if (end > stop)
                        out.push({ type: 'raw', text: html.slice(stop, end), at: stop });
                    i = end;
                    continue;
                }
            }
            i = stop;
            continue;
        }
        if (!text) textAt = i;
        text += html[i];
        i++;
    }
    flush();
    return out;
}

/** Indent elements (scripts and styles too); attributes stay on the tag's line. */
export function formatHtml(text: string, indent: number | 'tab' = 2): string {
    return beautify
        .html(text, {
            indent_size: indent === 'tab' ? 1 : indent,
            indent_char: indent === 'tab' ? '\t' : ' ',
            wrap_line_length: 0,
            preserve_newlines: true,
            max_preserve_newlines: 1,
            indent_inner_html: true,
            indent_scripts: 'normal',
            extra_liners: [],
        })
        .trim();
}

/**
 * Comments and spaces the page doesn't show are removed. Between inline elements one space is kept
 * ("<b>a</b> <i>b</i>" still reads "a b"); pre, textarea, script and style are copied as they are.
 */
export function minifyHtml(text: string): string {
    const tokens = tokenize(text);
    const nameOf = (t: Token | undefined) =>
        t && (t.type === 'open' || t.type === 'close') ? t.name : '';
    let out = '';
    tokens.forEach((t, k) => {
        switch (t.type) {
            case 'comment':
                // Conditional comments (<!--[if IE]>) do something: keep them
                if (/^<!--\[if/i.test(t.text)) out += t.text;
                break;
            case 'doctype':
            case 'raw':
            case 'close':
                out += t.text;
                break;
            case 'open':
                out += t.text.replace(/\s+/g, ' ').replace(/\s+(\/?>)$/, '$1');
                break;
            case 'text': {
                if (t.text.trim()) {
                    const s = t.text.replace(/\s+/g, ' ');
                    // Text on both sides of a removed comment: one space, not two
                    out += out.endsWith(' ') && s.startsWith(' ') ? s.slice(1) : s;
                    break;
                }
                // Whitespace only: gone next to a block, one space between inline elements
                const prev = nameOf(tokens[k - 1]);
                const next = nameOf(tokens[k + 1]);
                if (prev && next && !BLOCK.has(prev) && !BLOCK.has(next)) out += ' ';
                break;
            }
        }
    });
    return out.trim();
}

export interface HtmlIssue {
    severity: 'error' | 'warning';
    line: number;
    col: number;
    message: string;
    hint: string;
}
export interface HtmlReport {
    issues: HtmlIssue[];
    elements: number;
    depth: number;
    ids: number;
    comments: number;
    /** A whole page (doctype or <html>), not a fragment. */
    document: boolean;
}

/** Check a page or fragment: tags that never close or close nothing, and common page problems. */
export function checkHtml(text: string): HtmlReport {
    const lineStarts = [0];
    for (let i = 0; i < text.length; i++) if (text[i] === '\n') lineStarts.push(i + 1);
    const pos = (at: number) => {
        let lo = 0;
        let hi = lineStarts.length - 1;
        while (lo < hi) {
            const mid = (lo + hi + 1) >> 1;
            if (lineStarts[mid] <= at) lo = mid;
            else hi = mid - 1;
        }
        return { line: lo + 1, col: at - lineStarts[lo] + 1 };
    };
    const issues: HtmlIssue[] = [];
    const add = (severity: HtmlIssue['severity'], at: number, message: string, hint: string) =>
        issues.push({ severity, ...pos(at), message, hint });

    const stack: { name: string; at: number }[] = [];
    const ids = new Map<string, number>();
    let elements = 0;
    let depth = 0;
    let comments = 0;
    let document = false;
    let lang = false;
    let title = false;
    const labelled = new Set<string>();
    const controls: { id: string | null; at: number; type: string; aria: boolean }[] = [];

    const popTo = (name: string) => {
        // Close back to `name`; elements left open on the way are errors unless their end is optional
        while (stack.length) {
            const top = stack.pop()!;
            if (top.name === name) return;
            if (!OPTIONAL_END.has(top.name))
                add(
                    'error',
                    top.at,
                    `<${top.name}> is never closed`,
                    `Add </${top.name}> before </${name}>`,
                );
        }
    };

    for (const t of tokenize(text)) {
        if (t.type === 'comment') {
            comments++;
            if (!t.closed) add('error', t.at, 'This comment is never closed', 'End it with -->');
        } else if (t.type === 'doctype') {
            document = true;
        } else if (t.type === 'open') {
            elements++;
            if (t.name === 'html') {
                document = true;
                lang = t.attrs.some((a) => a.name === 'lang' && a.value);
            }
            if (t.name === 'title') title = true;
            if (DEPRECATED.has(t.name))
                add('warning', t.at, `<${t.name}> is obsolete`, 'Use CSS for the look instead');
            const seen = new Set<string>();
            for (const a of t.attrs) {
                if (seen.has(a.name))
                    add(
                        'error',
                        a.at,
                        `${a.name} is set twice on <${t.name}>`,
                        'Keep one; browsers ignore the second',
                    );
                seen.add(a.name);
                if (a.name === 'id' && a.value) ids.set(a.value, (ids.get(a.value) ?? 0) + 1);
            }
            const attr = (n: string) => t.attrs.find((a) => a.name === n);
            if (t.name === 'img' && !attr('alt'))
                add(
                    'warning',
                    t.at,
                    '<img> has no alt text',
                    'Describe the image, or alt="" if it is decoration',
                );
            if (t.name === 'a' && !attr('href'))
                add(
                    'warning',
                    t.at,
                    '<a> has no href',
                    'Add a link, or use a <button> for an action',
                );
            if (t.name === 'label' && attr('for')?.value) labelled.add(attr('for')!.value!);
            if (['input', 'select', 'textarea'].includes(t.name)) {
                const type = (attr('type')?.value ?? 'text').toLowerCase();
                if (!['hidden', 'submit', 'button', 'reset', 'image'].includes(type))
                    controls.push({
                        id: attr('id')?.value ?? null,
                        at: t.at,
                        type: t.name,
                        aria: !!(attr('aria-label') || attr('aria-labelledby') || attr('title')),
                    });
            }
            if (VOID.has(t.name)) continue;
            if (t.selfClosing) {
                add(
                    'warning',
                    t.at,
                    `<${t.name}/> doesn't close itself in HTML`,
                    `Write <${t.name}></${t.name}>`,
                );
                continue;
            }
            // What browsers close for you: an open <p> before a block, a <li> before the next <li>…
            const top = stack[stack.length - 1]?.name;
            if (top === 'p' && BLOCK.has(t.name)) stack.pop();
            else if (
                top === t.name &&
                ['li', 'option', 'dt', 'dd', 'tr', 'td', 'th'].includes(t.name)
            )
                stack.pop();
            else if ((t.name === 'td' || t.name === 'th') && (top === 'td' || top === 'th'))
                stack.pop();
            stack.push({ name: t.name, at: t.at });
            depth = Math.max(depth, stack.length);
        } else if (t.type === 'close') {
            if (VOID.has(t.name)) {
                add(
                    'warning',
                    t.at,
                    `</${t.name}> isn't needed`,
                    `<${t.name}> never has an end tag`,
                );
            } else if (stack.some((s) => s.name === t.name)) {
                popTo(t.name);
            } else if (!OPTIONAL_END.has(t.name)) {
                add(
                    'error',
                    t.at,
                    `</${t.name}> closes nothing`,
                    `Remove it, or add the opening <${t.name}>`,
                );
            }
        }
    }
    for (const left of stack)
        if (!OPTIONAL_END.has(left.name))
            add('error', left.at, `<${left.name}> is never closed`, `Add </${left.name}>`);

    for (const [id, n] of ids)
        if (n > 1) {
            const at = text.search(
                new RegExp(`id\\s*=\\s*["']?${id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["'\\s>]`),
            );
            add(
                'error',
                Math.max(0, at),
                `id="${id}" is used ${n} times`,
                'An id must be unique on the page',
            );
        }
    for (const c of controls)
        if (!c.aria && !(c.id && labelled.has(c.id)))
            add('warning', c.at, `<${c.type}> has no label`, 'Add <label for="…">, or aria-label');
    if (document && !lang)
        add(
            'warning',
            0,
            '<html> has no lang',
            'Add lang="en" (or the page’s language) for screen readers',
        );
    if (document && !title)
        add(
            'warning',
            0,
            'The page has no <title>',
            'Add one in <head>: it names the tab and search results',
        );

    issues.sort((a, b) =>
        a.severity !== b.severity
            ? a.severity === 'error'
                ? -1
                : 1
            : a.line - b.line || a.col - b.col,
    );
    return { issues, elements, depth, ids: ids.size, comments, document };
}

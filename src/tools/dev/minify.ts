import { ToolError } from '@/tools/define';

const lineOf = (source: string, at: number) => source.slice(0, at).split('\n').length;

const CSS_TOKEN =
    /\/\*[\s\S]*?\*\/|"(?:\\[\s\S]|[^"\\\n])*"|'(?:\\[\s\S]|[^'\\\n])*'|url\(\s*(?:\\.|[^()"'\s\\])*\s*\)|\\[\s\S]|\s+|[\s\S]/gi;

function conditionOf(parts: string[]) {
    let depth = 0;
    return parts
        .filter((part, index) => {
            if (part === '(') depth += 1;
            if (part === ')') depth -= 1;
            return !(
                depth > 0 &&
                part === ' ' &&
                (parts[index - 1] === ':' || parts[index + 1] === ':')
            );
        })
        .join('')
        .trim();
}

function prelude(parts: string[]) {
    if (parts[0] === '@') return conditionOf(parts);
    let depth = 0;
    let out = '';
    for (const part of parts) {
        if (part === '(' || part === '[') depth += 1;
        if (part === ')' || part === ']') depth -= 1;
        if (depth === 0 && /^[>~+]$/.test(part)) {
            out = `${out.trimEnd()}${part}`;
            continue;
        }
        if (part === ' ' && /[>~+]$/.test(out) && depth === 0) continue;
        out += part;
    }
    return out.trim();
}

function declaration(parts: string[]) {
    const text = parts.join('').trim();
    if (text.startsWith('@')) return text;
    const at = parts.indexOf(':');
    if (at < 0) return text;
    const name = parts.slice(0, at).join('').trim();
    const value = parts
        .slice(at + 1)
        .join('')
        .trim();
    if (!value && name.startsWith('--')) return `${name}: `;
    return `${name}:${value.replace(/\s*!\s*important$/i, '!important')}`;
}

export function minifyCss(source: string) {
    const out: string[] = [];
    let parts: string[] = [];
    let depth = 0;
    let round = 0;
    let at = 0;
    const opened: number[] = [];
    for (const token of source.match(CSS_TOKEN) ?? []) {
        const start = at;
        at += token.length;
        const last = parts.at(-1);
        if (token.startsWith('/*') && token.length > 3) {
            if (token.startsWith('/*!')) out.push(token);
            else if (parts.length && last !== ' ' && /[\w)]$/.test(last ?? '')) parts.push(' ');
        } else if (/^\s+$/.test(token)) {
            if (parts.length && last !== ' ' && !/^[,(]$/.test(last ?? '')) parts.push(' ');
        } else if (token === '{' && !round) {
            out.push(prelude(parts), '{');
            parts = [];
            depth += 1;
            opened.push(start);
        } else if (token === ';' && !round) {
            const text = declaration(parts);
            if (text) out.push(text, ';');
            parts = [];
        } else if (token === '}' && !round) {
            const text = declaration(parts);
            if (depth === 0)
                throw new ToolError(
                    'Unexpected “}”',
                    `Line ${lineOf(source, start)}: this “}” closes nothing.`,
                );
            if (text) out.push(text);
            else if (out.at(-1) === ';') out.pop();
            out.push('}');
            parts = [];
            depth -= 1;
            opened.pop();
        } else {
            if (token === '(') round += 1;
            if (token === ')') round = Math.max(0, round - 1);
            if (/^[,)]$/.test(token) && last === ' ') parts.pop();
            parts.push(token);
        }
    }
    if (depth)
        throw new ToolError(
            'Unclosed block',
            `Line ${lineOf(source, opened.at(-1) ?? 0)}: this “{” has no matching “}”.`,
        );
    return [...out, declaration(parts)].join('').trim();
}

const BLOCKS = new Set(
    '!doctype html head body title meta link base script style noscript template address article aside blockquote center dd details dialog dir div dl dt fieldset figcaption figure footer form h1 h2 h3 h4 h5 h6 header hgroup hr legend li main menu nav ol optgroup option p pre section summary table caption colgroup col tbody td tfoot th thead tr ul br'.split(
        ' ',
    ),
);

const HTML_TOKEN =
    /<!--[\s\S]*?-->|<(script|style|textarea|pre)\b(?:"[^"]*"|'[^']*'|[^>"'])*>[\s\S]*?<\/\1\s*>|<!?\/?[a-z](?:"[^"]*"|'[^']*'|[^>"'])*>|[^<]+|</gi;

const tidyTag = (tag: string) =>
    tag
        .split(/("[^"]*"|'[^']*')/)
        .map((part, index) =>
            index % 2 ? part : part.replace(/\s+/g, ' ').replace(/\s*=\s*$/, '='),
        )
        .join('')
        .replace(/\s+>$/, '>');

const nameOf = (tag: string) => tag.match(/^<\/?(!?[a-z][\w:-]*)/i)?.[1]?.toLowerCase() ?? '';

export function minifyHtml(source: string) {
    const tokens = (source.match(HTML_TOKEN) ?? []).filter(
        (token) => !(token.startsWith('<!--') && !/^<!--(\[if|<!\[|\s*\/?ko)/i.test(token)),
    );
    const merged: string[] = [];
    for (const token of tokens) {
        const last = merged.at(-1);
        if (last !== undefined && !last.startsWith('<') && !token.startsWith('<'))
            merged[merged.length - 1] = last + token;
        else merged.push(token);
    }
    const isBlock = (token?: string) =>
        token === undefined || (token.startsWith('<') && BLOCKS.has(nameOf(token)));
    return merged
        .map((token, index) => {
            const name = nameOf(token);
            if (!name) {
                if (token.startsWith('<')) return token;
                let text = token.replace(/[ \t\r\n\f]+/g, ' ');
                if (isBlock(merged[index - 1])) text = text.replace(/^ /, '');
                if (isBlock(merged[index + 1])) text = text.replace(/ $/, '');
                return text;
            }
            const raw = token.match(
                /^(<(script|style|textarea|pre)\b(?:"[^"]*"|'[^']*'|[^>"'])*>)([\s\S]*)(<\/\2\s*>)$/i,
            );
            if (!raw) return tidyTag(token);
            const [, open = '', , body = '', close = ''] = raw;
            const kept =
                name === 'style' ? minifyCss(body) : name === 'script' ? body.trim() : body;
            return `${tidyTag(open)}${kept}${close}`;
        })
        .join('');
}

console.assert(
    minifyCss('/* x */ a > b , c :hover { color : red ; width: calc( 1px + 2px ) ; }') ===
        'a>b,c :hover{color:red;width:calc(1px + 2px)}',
    'CSS minify keeps meaning',
);
console.assert(
    minifyHtml('<ul>\n <li>a</li>\n</ul><p><b>x</b> <i>y</i></p><pre> k </pre>') ===
        '<ul><li>a</li></ul><p><b>x</b> <i>y</i></p><pre> k </pre>',
    'HTML minify keeps inline spaces',
);

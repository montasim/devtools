import { highlightCss } from './css';
import { highlightJs } from './javascript';
import { highlightCsv } from './csv';
import { highlightJson } from './format';
import { highlightMarkdown } from './markdown';
import { highlightSql } from './sql';
import { escapeHtml } from './types';
import { highlightXml } from './xml';
import { highlightYaml } from './yaml';
import { highlightToml } from './toml';
import { highlightEnv } from './env';

export type Language =
    | 'json'
    | 'typescript'
    | 'yaml'
    | 'toml'
    | 'env'
    | 'graphql'
    | 'xml'
    | 'toon'
    | 'csv'
    | 'sql'
    | 'css'
    | 'javascript'
    | 'markdown'
    | 'html'
    | 'string'
    | 'jwt'
    | 'text';

/** Line-safe syntax colouring (tok-* classes) for every result language. Input is escaped first. */
export function highlight(text: string, language: Language): string {
    const plain = escapeHtml(text);
    switch (language) {
        case 'json':
            return highlightJson(text);
        case 'typescript':
            return plain
                .replace(/\b(export|interface|type)\b/g, '<span class="tok-bool">$1</span>')
                .replace(
                    /: (string|number|boolean|unknown|null)/g,
                    ': <span class="tok-num">$1</span>',
                );
        case 'yaml':
            return highlightYaml(text);
        case 'toml':
            return highlightToml(text);
        case 'env':
            return highlightEnv(text);
        case 'graphql':
            return highlightGraphql(text);
        case 'xml':
            return highlightXml(text);
        case 'html':
            return highlightXml(text);
        case 'css':
            return highlightCss(text);
        case 'javascript':
            return highlightJs(text);
        case 'sql':
            return highlightSql(text);
        case 'markdown':
            return highlightMarkdown(text);
        case 'csv':
            return highlightCsv(text);
        case 'toon':
            return plain.replace(
                /^(\s*)([^:\n[]+)(\[\d+\])?(\{[^}]*\})?:/gm,
                '$1<span class="tok-key">$2</span><span class="tok-num">$3</span><span class="tok-bool">$4</span>:',
            );
        case 'string':
            return `<span class="tok-str">${plain}</span>`;
        case 'jwt':
            return highlightJwt(plain);
        default:
            return plain;
    }
}

const JWT_PARTS = ['tok-null', 'tok-bool', 'tok-key'];
/** A JWT's parts in turn: header, payload, signature (escaped text in). */
const highlightJwt = (plain: string) =>
    plain
        .split('.')
        .map((part, i) => `<span class="${JWT_PARTS[i % 3]}">${part}</span>`)
        .join('<span class="tok-punc">.</span>');

const GQL_WORDS =
    /^(query|mutation|subscription|fragment|on|type|input|enum|interface|union|scalar|schema|extend|directive|implements|repeatable|true|false|null)$/;
const GQL_TOKEN =
    /(#.*$)|("(?:[^"\\]|\\.)*"?)|(\$\w+)|(@\w+)|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|([A-Za-z_]\w*)|([^#"$@\w-]+|-)/g;

/** GraphQL, line by line: comments, strings, keywords, $variables, @directives and numbers. */
function highlightGraphql(text: string): string {
    return text
        .split('\n')
        .map((line) =>
            line.replace(GQL_TOKEN, (m, comment, str, variable, directive, num, word) => {
                const tok = comment
                    ? 'tok-null'
                    : str
                      ? 'tok-str'
                      : variable || directive || num
                        ? 'tok-num'
                        : word && GQL_WORDS.test(word)
                          ? 'tok-bool'
                          : '';
                return tok ? `<span class="${tok}">${escapeHtml(m)}</span>` : escapeHtml(m);
            }),
        )
        .join('\n');
}

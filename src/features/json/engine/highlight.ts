import { highlightCss } from './css';
import { highlightCsv } from './csv';
import { highlightJson } from './format';
import { highlightMarkdown } from './markdown';
import { highlightSql } from './sql';
import { escapeHtml } from './types';
import { highlightXml } from './xml';
import { highlightYaml } from './yaml';

export type Language =
    | 'json'
    | 'typescript'
    | 'yaml'
    | 'xml'
    | 'toon'
    | 'csv'
    | 'sql'
    | 'css'
    | 'markdown'
    | 'html'
    | 'string'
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
        case 'xml':
            return highlightXml(text);
        case 'html':
            return highlightXml(text);
        case 'css':
            return highlightCss(text);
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
        default:
            return plain;
    }
}

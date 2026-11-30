import { highlightJson } from './format';
import { escapeHtml } from './types';

export type Language = 'json' | 'typescript' | 'yaml' | 'xml' | 'toon' | 'string' | 'text';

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
            return plain.replace(/^(\s*-?\s*)([\w."-]+):/gm, '$1<span class="tok-key">$2</span>:');
        case 'xml':
            return plain.replace(/(&lt;\/?)([\w.-]+)/g, '$1<span class="tok-key">$2</span>');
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

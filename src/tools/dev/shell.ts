import { ToolError } from '@/tools/define';

export function shellWords(source: string) {
    const text = source
        .trim()
        .replace(/^\$\s+/, '')
        .replace(/(\\|\^|`)[ \t]*\r?\n[ \t]*/g, ' ');
    const words: string[] = [];
    let word = '';
    let open = false;
    let at = 0;
    const closing = (quote: string) =>
        new ToolError('Unclosed quote', `A ${quote} opens a value that never closes.`);
    while (at < text.length) {
        const char = text[at] ?? '';
        if (char === "'" || (char === '$' && text[at + 1] === "'")) {
            const ansi = char === '$';
            at += ansi ? 2 : 1;
            open = true;
            while (text[at] !== "'") {
                if (at >= text.length) throw closing("'");
                if (ansi && text[at] === '\\') {
                    const next = text[at + 1] ?? '';
                    const long = text.slice(at).match(/^\\(?:u([0-9a-f]{4})|x([0-9a-f]{2}))/i);
                    if (long) {
                        word += String.fromCharCode(parseInt(long[1] ?? long[2] ?? '', 16));
                        at += long[0].length;
                        continue;
                    }
                    word += ({ n: '\n', r: '\r', t: '\t' } as Record<string, string>)[next] ?? next;
                    at += 2;
                    continue;
                }
                word += text[at];
                at += 1;
            }
            at += 1;
        } else if (char === '"') {
            at += 1;
            open = true;
            while (text[at] !== '"') {
                if (at >= text.length) throw closing('"');
                if (text[at] === '\\' && /["\\$`]/.test(text[at + 1] ?? '')) at += 1;
                word += text[at];
                at += 1;
            }
            at += 1;
        } else if (/\s/.test(char)) {
            if (word || open) words.push(word);
            word = '';
            open = false;
            at += 1;
        } else if (/[|;&<>]/.test(char)) {
            break;
        } else {
            if (char === '\\') at += 1;
            word += text[at] ?? '';
            at += 1;
        }
    }
    if (word || open) words.push(word);
    return words;
}

console.assert(
    shellWords(`a 'b c' "d\\"e" f\\ g \\\n h ''`).join('|') === 'a|b c|d"e|f g|h|',
    'shell quoting',
);

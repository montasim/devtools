import { decodePDFRawStream, PDFArray, PDFRawStream, type PDFPage } from 'pdf-lib';

export type Token = { text: string; from: number; to: number; op: boolean };

const SPACE = /[\s\0]/;
const BREAK = /[\s\0()<>[\]{}/%]/;

function stringEnd(source: string, from: number) {
    let depth = 0;
    for (let at = from; at < source.length; at++) {
        const char = source[at];
        if (char === '\\') at += 1;
        else if (char === '(') depth += 1;
        else if (char === ')' && --depth === 0) return at + 1;
    }
    return source.length;
}

export function tokensOf(source: string) {
    const tokens: Token[] = [];
    let at = 0;
    while (at < source.length) {
        const char = source[at] ?? '';
        const from = at;
        if (SPACE.test(char)) {
            at += 1;
            continue;
        }
        if (char === '%') {
            while (at < source.length && !/[\r\n]/.test(source[at] ?? '')) at += 1;
            continue;
        }
        if (char === '(') at = stringEnd(source, at);
        else if (source.startsWith('<<', at) || source.startsWith('>>', at)) at += 2;
        else if (char === '<') {
            const end = source.indexOf('>', at);
            at = end < 0 ? source.length : end + 1;
        } else if (/[[\]{}>)]/.test(char)) at += 1;
        else {
            at += 1;
            while (at < source.length && !BREAK.test(source[at] ?? '')) at += 1;
        }
        const text = source.slice(from, at);
        if (text === 'ID') {
            const end = /[\s\0]EI(?=[\s\0]|$)/.exec(source.slice(at));
            at = end ? at + end.index + 3 : source.length;
        }
        tokens.push({ text, from, to: at, op: /^[A-Za-z'"][\w*'"]*$/.test(text) });
    }
    return tokens;
}

export const latin = (bytes: Uint8Array) => {
    let text = '';
    for (let at = 0; at < bytes.length; at += 8192)
        text += String.fromCharCode(...bytes.subarray(at, at + 8192));
    return text;
};

export const bytesFrom = (text: string) => Uint8Array.from(text, (char) => char.charCodeAt(0));

export function contentOf(page: PDFPage) {
    const contents = page.node.Contents();
    const parts =
        contents instanceof PDFArray
            ? contents.asArray().map((_, index) => contents.lookup(index))
            : [contents];
    return parts
        .map((part) =>
            part instanceof PDFRawStream ? latin(decodePDFRawStream(part).decode()) : '',
        )
        .join('\n');
}

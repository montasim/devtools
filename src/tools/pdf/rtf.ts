import { escapeHtml } from '@/lib/markdown';

type Look = { bold: boolean; italic: boolean; underline: boolean; size: number; skip: boolean };

const SKIPPED =
    /^(?:fonttbl|colortbl|stylesheet|info|pict|header|footer|headerl|headerr|footerl|footerr|listtable|listoverridetable|themedata|datastore|generator|fldinst|object|xmlnstbl|latentstyles|rsidtbl|pn|bkmkstart|bkmkend|shppict|nonshppict)$/;
const SIGNS: Record<string, string> = {
    tab: '\t',
    emdash: '—',
    endash: '–',
    lquote: '‘',
    rquote: '’',
    ldblquote: '“',
    rdblquote: '”',
    bullet: '•',
    '~': '\u00a0',
    '-': '',
    _: '-',
    '\\': '\\',
    '{': '{',
    '}': '}',
};

export function rtfHtml(source: string) {
    const page = /\\ansicpg(\d+)/.exec(source)?.[1] ?? '1252';
    const decoder = (() => {
        try {
            return new TextDecoder(`windows-${page}`);
        } catch {
            return new TextDecoder('windows-1252');
        }
    })();
    const parts: string[] = [];
    let words = '';
    let align = 'left';
    let look: Look = { bold: false, italic: false, underline: false, size: 24, skip: false };
    let cells: string[] | undefined;
    let row: string[] = [];
    const rows: string[] = [];
    const kept: Look[] = [];
    let after = 1;
    let drop = 0;
    const add = (text: string) => {
        if (look.skip || !text) return;
        const css = [
            look.bold ? 'font-weight:700' : '',
            look.italic ? 'font-style:italic' : '',
            look.underline ? 'text-decoration:underline' : '',
            `font-size:${look.size / 2}pt`,
        ].filter(Boolean);
        words += `<span style="${css.join(';')};white-space:pre-wrap">${escapeHtml(text)}</span>`;
    };
    const closeTable = () => {
        if (rows.length) parts.push(`<table>${rows.splice(0).join('')}</table>`);
    };
    const paragraph = () => {
        if (cells) {
            words += '<br>';
            return;
        }
        closeTable();
        parts.push(`<p style="margin:0;text-align:${align}">${words || '&nbsp;'}</p>`);
        words = '';
    };
    const pattern = /\\([a-z]+)(-?\d+)? ?|\\'([0-9a-f]{2})|\\([^a-z])|([{}])|([^\\{}\r\n]+)/gi;
    for (const [, name, value, hex, sign, brace, text] of source.matchAll(pattern)) {
        if (brace === '{') kept.push({ ...look });
        else if (brace === '}') look = kept.pop() ?? look;
        else if (hex) {
            if (drop) drop -= 1;
            else add(decoder.decode(Uint8Array.of(Number.parseInt(hex, 16))));
        } else if (text !== undefined) {
            add(text.slice(drop));
            drop = Math.max(0, drop - text.length);
        } else if (sign === '*') look.skip = true;
        else if (sign !== undefined) add(SIGNS[sign] ?? '');
        else if (name) {
            const on = value !== '0';
            if (SKIPPED.test(name)) look.skip = true;
            else if (name === 'par') paragraph();
            else if (name === 'line') words += look.skip ? '' : '<br>';
            else if (name === 'page') parts.push('<div style="break-after:page"></div>');
            else if (name === 'b') look.bold = on;
            else if (name === 'i') look.italic = on;
            else if (name === 'ul') look.underline = on;
            else if (name === 'ulnone') look.underline = false;
            else if (name === 'fs') look.size = Number(value) || 24;
            else if (name === 'plain')
                look = { ...look, bold: false, italic: false, underline: false, size: 24 };
            else if (name === 'pard') {
                align = 'left';
                cells = undefined;
            } else if (name === 'intbl') cells = row;
            else if (name === 'cell') {
                row.push(`<td>${words}</td>`);
                words = '';
            } else if (name === 'row') {
                rows.push(`<tr>${row.join('')}</tr>`);
                row = [];
                cells = undefined;
            } else if (name === 'qc') align = 'center';
            else if (name === 'qr') align = 'right';
            else if (name === 'qj') align = 'justify';
            else if (name === 'uc') after = Number(value) || 0;
            else if (name === 'u') {
                const code = Number(value);
                add(String.fromCharCode(code < 0 ? code + 65_536 : code));
                drop = after;
            } else if (name in SIGNS) add(SIGNS[name]);
        }
    }
    if (words) paragraph();
    closeTable();
    return parts.join('');
}

const probe = rtfHtml(
    String.raw`{\rtf1\ansi\ansicpg1252{\fonttbl{\f0 Arial;}}\f0\fs24 Caf\'e9 {\b bold} \u8364?5\par\trowd\intbl A\cell B\cell\row\pard End\par}`,
);
console.assert(
    probe.includes('Café'.slice(0, 3)) &&
        probe.includes('é') &&
        probe.includes('font-weight:700') &&
        probe.includes('€') &&
        !probe.includes('?') &&
        !probe.includes('Arial;') &&
        probe.includes('</td></tr></table>'),
    'RTF text, looks and tables are read',
);

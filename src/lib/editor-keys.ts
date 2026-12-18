export type Edit = { text: string; start: number; end: number };

const OPENERS: Record<string, string> = {
    '(': ')',
    '[': ']',
    '{': '}',
    '"': '"',
    "'": "'",
    '`': '`',
};
const CLOSERS = new Set(Object.values(OPENERS));
const QUOTES = new Set(['"', "'", '`']);

export function indentUnit(tabSize: number, tabs: boolean) {
    return tabs ? '\t' : ' '.repeat(tabSize);
}

const lineStart = (text: string, at: number) => text.lastIndexOf('\n', at - 1) + 1;

function lineEnd(text: string, at: number) {
    const end = text.indexOf('\n', at);
    return end < 0 ? text.length : end;
}

export function indent({ text, start, end }: Edit, unit: string): Edit {
    if (!text.slice(start, end).includes('\n'))
        return {
            text: text.slice(0, start) + unit + text.slice(end),
            start: start + unit.length,
            end: start + unit.length,
        };
    const from = lineStart(text, start);
    const lines = text.slice(from, end).split('\n');
    const block = lines.map((line) => unit + line).join('\n');
    return {
        text: text.slice(0, from) + block + text.slice(end),
        start: start + unit.length,
        end: end + unit.length * lines.length,
    };
}

export function outdent({ text, start, end }: Edit, tabSize: number): Edit {
    const from = lineStart(text, start);
    const to = lineEnd(text, end);
    const pattern = new RegExp(`^(\\t| {1,${tabSize}})`);
    let removedFirst = 0;
    let removed = 0;
    const block = text
        .slice(from, to)
        .split('\n')
        .map((line, index) => {
            const cut = pattern.exec(line)?.[0].length ?? 0;
            if (index === 0) removedFirst = cut;
            removed += cut;
            return line.slice(cut);
        })
        .join('\n');
    return {
        text: text.slice(0, from) + block + text.slice(to),
        start: Math.max(from, start - removedFirst),
        end: Math.max(from, end - removed),
    };
}

export function closePair({ text, start, end }: Edit, key: string): Edit | undefined {
    const next = text[end];
    if (CLOSERS.has(key) && start === end && next === key)
        return { text, start: start + 1, end: start + 1 };
    const closer = OPENERS[key];
    if (!closer) return undefined;
    if (start !== end)
        return {
            text: text.slice(0, start) + key + text.slice(start, end) + closer + text.slice(end),
            start: start + 1,
            end: end + 1,
        };
    if (next !== undefined && !/[\s)\]},;:]/.test(next)) return undefined;
    if (QUOTES.has(key) && /\w/.test(text[start - 1] ?? '')) return undefined;
    return {
        text: text.slice(0, start) + key + closer + text.slice(end),
        start: start + 1,
        end: start + 1,
    };
}

export function deletePair({ text, start, end }: Edit): Edit | undefined {
    if (start !== end || start === 0) return undefined;
    const opener = text[start - 1] ?? '';
    if (OPENERS[opener] === undefined || text[start] !== OPENERS[opener]) return undefined;
    return {
        text: text.slice(0, start - 1) + text.slice(start + 1),
        start: start - 1,
        end: start - 1,
    };
}

export function formatJson(pasted: string, unit: string) {
    const trimmed = pasted.trim();
    if (!/^[[{]/.test(trimmed)) return undefined;
    try {
        return JSON.stringify(JSON.parse(trimmed), null, unit);
    } catch {
        return undefined;
    }
}

export type Caret = { text: string; cursor: number };

function verticalMove(text: string, cursor: number, down: boolean) {
    const from = lineStart(text, cursor);
    const column = cursor - from;
    if (down) {
        const end = lineEnd(text, cursor);
        if (end >= text.length) return cursor;
        return Math.min(end + 1 + column, lineEnd(text, end + 1));
    }
    if (from === 0) return cursor;
    const above = lineStart(text, from - 1);
    return Math.min(above + column, from - 1);
}

export type VimMode = 'normal' | 'insert';
export type VimState = { mode: VimMode; pending: string; register: string };
export type VimResult = Caret & { vim: VimState; undo?: boolean };

export const VIM_START: VimState = { mode: 'normal', pending: '', register: '' };

const kind = (char: string | undefined) =>
    char === undefined || /\s/.test(char) ? 0 : /\w/.test(char) ? 1 : 2;

function wordForward(text: string, cursor: number) {
    let at = cursor;
    const start = kind(text[at]);
    if (start) while (at < text.length && kind(text[at]) === start) at += 1;
    while (at < text.length && kind(text[at]) === 0) at += 1;
    return Math.min(at, Math.max(0, text.length - 1));
}

function wordBack(text: string, cursor: number) {
    let at = cursor - 1;
    while (at > 0 && kind(text[at]) === 0) at -= 1;
    const start = kind(text[at]);
    while (at > 0 && kind(text[at - 1]) === start) at -= 1;
    return Math.max(0, at);
}

const lastChar = (text: string, at: number) => Math.max(lineStart(text, at), lineEnd(text, at) - 1);

export function vimKey(
    text: string,
    cursor: number,
    key: string,
    vim: VimState,
): VimResult | undefined {
    const stay = (next: number, change: Partial<VimState> = {}) => ({
        text,
        cursor: next,
        vim: { ...vim, pending: '', ...change },
    });
    const edit = (next: string, at: number, change: Partial<VimState> = {}) => ({
        text: next,
        cursor: at,
        vim: { ...vim, pending: '', ...change },
    });
    const from = lineStart(text, cursor);
    const to = lineEnd(text, cursor);
    if (vim.mode === 'insert') {
        if (key !== 'Escape') return undefined;
        return stay(cursor > from ? cursor - 1 : cursor, { mode: 'normal' });
    }
    const combo = vim.pending + key;
    if (combo === 'gg') return stay(0);
    if (combo === 'dd') {
        const cut = text.slice(from, to + 1);
        const register = cut.endsWith('\n') ? cut : `${cut}\n`;
        const removeFrom = to >= text.length && from > 0 ? from - 1 : from;
        const next = text.slice(0, removeFrom) + text.slice(to + 1);
        return edit(
            next,
            Math.min(removeFrom === from ? from : lineStart(next, removeFrom), next.length),
            { register },
        );
    }
    if (combo === 'yy') return stay(cursor, { register: `${text.slice(from, to)}\n` });
    if (key === 'g' || key === 'd' || key === 'y')
        return { text, cursor, vim: { ...vim, pending: key } };
    switch (key) {
        case 'Escape':
            return stay(cursor);
        case 'h':
            return stay(Math.max(from, cursor - 1));
        case 'l':
            return stay(Math.min(lastChar(text, cursor), cursor + 1));
        case 'j':
        case 'k':
            return stay(verticalMove(text, cursor, key === 'j'));
        case 'w':
            return stay(wordForward(text, cursor));
        case 'b':
            return stay(wordBack(text, cursor));
        case '0':
            return stay(from);
        case '$':
            return stay(lastChar(text, cursor));
        case 'G':
            return stay(lineStart(text, text.length));
        case 'i':
            return stay(cursor, { mode: 'insert' });
        case 'a':
            return stay(Math.min(to, cursor + 1), { mode: 'insert' });
        case 'I':
            return stay(from + (/^[ \t]*/.exec(text.slice(from, to))?.[0].length ?? 0), {
                mode: 'insert',
            });
        case 'A':
            return stay(to, { mode: 'insert' });
        case 'o':
            return edit(`${text.slice(0, to)}\n${text.slice(to)}`, to + 1, { mode: 'insert' });
        case 'O':
            return edit(`${text.slice(0, from)}\n${text.slice(from)}`, from, { mode: 'insert' });
        case 'x': {
            if (cursor >= to) return stay(cursor);
            const next = text.slice(0, cursor) + text.slice(cursor + 1);
            return edit(next, Math.min(cursor, lastChar(next, cursor)), {
                register: text[cursor] ?? '',
            });
        }
        case 'p': {
            if (!vim.register) return stay(cursor);
            if (vim.register.endsWith('\n')) {
                const line = vim.register.slice(0, -1);
                return edit(`${text.slice(0, to)}\n${line}${text.slice(to)}`, to + 1);
            }
            const at = Math.min(to, cursor + 1);
            return edit(
                text.slice(0, at) + vim.register + text.slice(at),
                at + vim.register.length - 1,
            );
        }
        case 'u':
            return { ...stay(cursor), undo: true };
        default:
            return key.length === 1 || ['Enter', 'Backspace', 'Delete'].includes(key)
                ? stay(cursor)
                : undefined;
    }
}

export type EmacsResult = Caret & { kill: string };

export function emacsKey(
    text: string,
    cursor: number,
    key: string,
    kill: string,
): EmacsResult | undefined {
    const move = (next: number) => ({ text, cursor: next, kill });
    const to = lineEnd(text, cursor);
    switch (key) {
        case 'a':
            return move(lineStart(text, cursor));
        case 'e':
            return move(to);
        case 'f':
            return move(Math.min(text.length, cursor + 1));
        case 'b':
            return move(Math.max(0, cursor - 1));
        case 'n':
        case 'p':
            return move(verticalMove(text, cursor, key === 'n'));
        case 'd':
            return { text: text.slice(0, cursor) + text.slice(cursor + 1), cursor, kill };
        case 'k': {
            const until = to === cursor ? Math.min(text.length, to + 1) : to;
            return {
                text: text.slice(0, cursor) + text.slice(until),
                cursor,
                kill: text.slice(cursor, until),
            };
        }
        case 'y':
            return {
                text: text.slice(0, cursor) + kill + text.slice(cursor),
                cursor: cursor + kill.length,
                kill,
            };
        default:
            return undefined;
    }
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const vimRun = (text: string, cursor: number, keys: string[], vim: VimState = VIM_START) =>
    keys.reduce<VimResult>(
        (state, key) => vimKey(state.text, state.cursor, key, state.vim) ?? state,
        {
            text,
            cursor,
            vim,
        },
    );

console.assert(
    same(indent({ text: 'ab', start: 1, end: 1 }, '  '), { text: 'a  b', start: 3, end: 3 }),
    'Tab inserts the indent unit',
);
console.assert(
    indent({ text: 'a\nb', start: 0, end: 3 }, '\t').text === '\ta\n\tb',
    'Tab indents every selected line',
);
console.assert(
    outdent({ text: '    a\n\tb', start: 0, end: 8 }, 4).text === 'a\nb',
    'Shift+Tab outdents spaces and tabs',
);
console.assert(
    same(closePair({ text: '', start: 0, end: 0 }, '('), { text: '()', start: 1, end: 1 }),
    'an opener adds its closer',
);
console.assert(
    same(closePair({ text: '()', start: 1, end: 1 }, ')'), { text: '()', start: 2, end: 2 }),
    'typing the closer skips over it',
);
console.assert(
    closePair({ text: 'don', start: 3, end: 3 }, "'") === undefined,
    'a quote after a word stays single',
);
console.assert(
    closePair({ text: 'a', start: 0, end: 1 }, '[')?.text === '[a]',
    'an opener wraps the selection',
);
console.assert(
    same(deletePair({ text: 'x{}', start: 2, end: 2 }), { text: 'x', start: 1, end: 1 }),
    'Backspace removes an empty pair',
);
console.assert(
    formatJson('{"a":[1]}', '  ') === '{\n  "a": [\n    1\n  ]\n}',
    'JSON is pretty-printed',
);
console.assert(
    formatJson('{oops', '  ') === undefined && formatJson('12', '  ') === undefined,
    'only valid objects and arrays',
);
console.assert(
    vimRun('abc def', 0, ['w']).cursor === 4 && vimRun('abc def', 6, ['b']).cursor === 4,
    'w and b move by words',
);
console.assert(
    vimRun('ab\ncd', 1, ['j']).cursor === 4 && vimRun('ab\ncd', 4, ['k']).cursor === 1,
    'j and k keep the column',
);
console.assert(
    vimRun('ab\ncd', 4, ['g', 'g']).cursor === 0 && vimRun('ab\ncd', 0, ['G']).cursor === 3,
    'gg and G',
);
console.assert(
    vimRun('abc', 1, ['$']).cursor === 2 && vimRun('abc', 2, ['0']).cursor === 0,
    '0 and $',
);
console.assert(vimRun('a\nb\nc', 2, ['d', 'd']).text === 'a\nc', 'dd deletes the line');
console.assert(
    vimRun('a\nb', 0, ['y', 'y', 'p']).text === 'a\na\nb',
    'yy then p pastes the line below',
);
console.assert(
    vimRun('abc', 0, ['x']).text === 'bc' && vimRun('abc', 0, ['x', 'p']).text === 'bac',
    'x and p',
);
console.assert(
    vimRun('ab', 0, ['o']).text === 'ab\n' && vimRun('ab', 0, ['o']).vim.mode === 'insert',
    'o opens a line below',
);
console.assert(vimRun('ab', 1, ['O']).text === '\nab', 'O opens a line above');
console.assert(
    vimRun('  ab', 3, ['I']).cursor === 2 && vimRun('ab', 0, ['A']).cursor === 2,
    'I and A',
);
console.assert(
    vimRun('ab', 0, ['a']).cursor === 1 && vimRun('ab', 1, ['i', 'Escape']).cursor === 0,
    'a, i and Escape',
);
console.assert(vimRun('ab', 0, ['z']).text === 'ab', 'normal mode swallows other keys');
console.assert(
    emacsKey('ab\ncd', 4, 'a', '')?.cursor === 3 && emacsKey('ab\ncd', 3, 'e', '')?.cursor === 5,
    'C-a and C-e',
);
console.assert(
    same(emacsKey('abc\nd', 1, 'k', ''), { text: 'a\nd', cursor: 1, kill: 'bc' }),
    'C-k kills to the end of the line',
);
console.assert(emacsKey('a', 0, 'y', 'bc')?.text === 'bca', 'C-y yanks the kill');
console.assert(emacsKey('abc', 1, 'd', '')?.text === 'ac', 'C-d deletes forward');

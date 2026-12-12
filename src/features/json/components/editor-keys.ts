/*
 * Settings → Editors → Key bindings: the common Emacs and Vim moves on a plain textarea. Not a full
 * emulation: motions, a few edits and Vim's normal and insert modes.
 * shortcut: no counts, registers, visual mode or ex commands; add them if people ask.
 */

export type KeyMode = 'default' | 'vim' | 'emacs';
export type VimState = { normal: boolean; pending: string };

interface Text {
    value: string;
    at: number;
}

const lineStart = ({ value, at }: Text) => value.lastIndexOf('\n', at - 1) + 1;
const lineEnd = ({ value, at }: Text) => {
    const end = value.indexOf('\n', at);
    return end < 0 ? value.length : end;
};
/** The same column on the line above (-1) or below (+1). */
function verticalMove(t: Text, dir: 1 | -1) {
    const start = lineStart(t);
    const col = t.at - start;
    if (dir < 0) {
        if (start === 0) return t.at;
        const prevStart = lineStart({ value: t.value, at: start - 1 });
        return Math.min(prevStart + col, start - 1);
    }
    const end = lineEnd(t);
    if (end === t.value.length) return t.at;
    const nextEnd = lineEnd({ value: t.value, at: end + 1 });
    return Math.min(end + 1 + col, nextEnd);
}
const wordForward = ({ value, at }: Text) => {
    const m = /\w+\W*|\W+/y;
    m.lastIndex = at;
    return m.exec(value) ? m.lastIndex : value.length;
};
const wordBack = ({ value, at }: Text) => {
    const before = value.slice(0, at).match(/(\w+|[^\w\s]+)\s*$/);
    return before ? at - before[0].length : 0;
};

/** Where a motion key moves the caret, or undefined if it isn't one. */
function motion(t: Text, key: string, mode: 'vim' | 'emacs'): number | undefined {
    const moves: Record<string, () => number> =
        mode === 'vim'
            ? {
                  h: () => Math.max(lineStart(t), t.at - 1),
                  l: () => Math.min(lineEnd(t), t.at + 1),
                  j: () => verticalMove(t, 1),
                  k: () => verticalMove(t, -1),
                  w: () => wordForward(t),
                  b: () => wordBack(t),
                  '0': () => lineStart(t),
                  $: () => lineEnd(t),
                  G: () => t.value.length,
              }
            : {
                  'C-f': () => Math.min(t.value.length, t.at + 1),
                  'C-b': () => Math.max(0, t.at - 1),
                  'C-n': () => verticalMove(t, 1),
                  'C-p': () => verticalMove(t, -1),
                  'C-a': () => lineStart(t),
                  'C-e': () => lineEnd(t),
                  'M-f': () => wordForward(t),
                  'M-b': () => wordBack(t),
              };
    return moves[key]?.();
}

/** One edit: the new text and caret, or a move (caret only). */
export interface KeyResult {
    value?: string;
    at: number;
}

/**
 * What a key does under the chosen bindings; undefined lets the browser handle it.
 * `key` is the KeyboardEvent key with C- / M- for Ctrl / Alt (Emacs).
 */
export function applyKey(
    mode: KeyMode,
    key: string,
    t: Text,
    vim: VimState,
): KeyResult | undefined {
    if (mode === 'emacs') {
        if (key === 'C-k') {
            const end = lineEnd(t);
            const cut = end === t.at ? end + 1 : end; // at the end of a line, joins the next
            return { value: t.value.slice(0, t.at) + t.value.slice(cut), at: t.at };
        }
        if (key === 'C-d')
            return { value: t.value.slice(0, t.at) + t.value.slice(t.at + 1), at: t.at };
        const to = motion(t, key, 'emacs');
        return to === undefined ? undefined : { at: to };
    }
    if (mode !== 'vim') return undefined;
    if (!vim.normal) {
        if (key !== 'Escape') return undefined;
        vim.normal = true;
        return { at: Math.max(lineStart(t), t.at - 1) };
    }
    // Normal mode: every printable key is a command, never typed
    if (vim.pending === 'd') {
        vim.pending = '';
        if (key !== 'd') return { at: t.at };
        const start = lineStart(t);
        const end = Math.min(t.value.length, lineEnd(t) + 1);
        const value = t.value.slice(0, start) + t.value.slice(end);
        return { value, at: Math.min(start, value.length) };
    }
    const insert = (at: number, value?: string): KeyResult => {
        vim.normal = false;
        return { value, at };
    };
    switch (key) {
        case 'i':
            return insert(t.at);
        case 'a':
            return insert(Math.min(lineEnd(t), t.at + 1));
        case 'I':
            return insert(lineStart(t));
        case 'A':
            return insert(lineEnd(t));
        case 'o': {
            const end = lineEnd(t);
            return insert(end + 1, t.value.slice(0, end) + '\n' + t.value.slice(end));
        }
        case 'O': {
            const start = lineStart(t);
            return insert(start, t.value.slice(0, start) + '\n' + t.value.slice(start));
        }
        case 'x':
            return { value: t.value.slice(0, t.at) + t.value.slice(t.at + 1), at: t.at };
        case 'd':
            vim.pending = 'd';
            return { at: t.at };
    }
    const to = motion(t, key, 'vim');
    // Any other printable key does nothing in normal mode
    return to !== undefined ? { at: to } : key.length === 1 ? { at: t.at } : undefined;
}

// Self-check
if (import.meta.env?.DEV) {
    const run = (mode: KeyMode, keys: string[], value: string, at: number, normal = false) => {
        const vim = { normal, pending: '' };
        let t = { value, at };
        for (const k of keys) {
            const r = applyKey(mode, k, t, vim);
            if (r) t = { value: r.value ?? t.value, at: r.at };
        }
        return t;
    };
    const eq = (a: Text, b: Text, what: string) =>
        console.assert(a.value === b.value && a.at === b.at, what, a, b);
    eq(run('emacs', ['C-e'], 'ab\ncd', 0), { value: 'ab\ncd', at: 2 }, 'C-e');
    eq(run('emacs', ['C-k'], 'ab\ncd', 0), { value: '\ncd', at: 0 }, 'C-k');
    eq(run('emacs', ['C-n'], 'abc\nde', 2), { value: 'abc\nde', at: 6 }, 'C-n clamps');
    eq(run('vim', ['Escape', 'd', 'd'], 'ab\ncd', 4), { value: 'ab\n', at: 3 }, 'dd');
    eq(run('vim', ['j', 'x'], 'abc\ndef', 1, true), { value: 'abc\ndf', at: 5 }, 'j x');
    eq(run('vim', ['A', 'Escape'], 'abc', 0, true), { value: 'abc', at: 2 }, 'A Esc');
    eq(run('vim', ['w'], 'foo bar', 0, true), { value: 'foo bar', at: 4 }, 'w');
}

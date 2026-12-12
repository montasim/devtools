import { InboxDownloadIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import {
    type DragEvent,
    forwardRef,
    useImperativeHandle,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
} from 'react';

import { useFileRouting } from '@/features/library/file-routing';
import { cn } from '@/lib/utils';

import { readSetting, useSetting } from '@/features/settings/app-settings';

import { applyKey, type KeyMode, type VimState } from './editor-keys';

import { highlight } from '../engine';

/** What Close brackets and quotes adds after each opening character. */
const PAIRS: Record<string, string> = {
    '(': ')',
    '[': ']',
    '{': '}',
    '"': '"',
    "'": "'",
    '`': '`',
};
const CLOSERS = new Set(Object.values(PAIRS));
import type { InputKind } from '../tasks/registry';

export type EditorColour =
    | 'json'
    | 'xml'
    | 'yaml'
    | 'toml'
    | 'env'
    | 'graphql'
    | 'csv'
    | 'sql'
    | 'css'
    | 'html'
    | 'markdown'
    | 'jwt'
    | false;

/** The editor colours for a task's input (plain text and TOON stay uncoloured). */
export const editorColour = (input: InputKind): EditorColour =>
    input === 'sql-ddl'
        ? 'sql'
        : input === 'json' ||
            input === 'xml' ||
            input === 'yaml' ||
            input === 'toml' ||
            input === 'env' ||
            input === 'csv' ||
            input === 'sql' ||
            input === 'css' ||
            input === 'html' ||
            input === 'markdown'
          ? input
          : false;

export type LineMark = 'changed' | 'added' | 'removed' | 'err';

const TINT = {
    removed: 'bg-red-500/10',
    added: 'bg-emerald-500/10',
    changed: 'bg-amber-500/10',
};

export interface CodeEditorHandle {
    /** Scroll to a line and select it so the eye lands on it. */
    revealLine: (line: number, col?: number) => void;
    focus: () => void;
}

interface CodeEditorProps {
    /** id of the textarea (its label points at it). */
    id: string;
    /** Screen-reader label of the textarea. */
    label: string;
    value: string;
    onChange: (value: string) => void;
    placeholder: string;
    /** Colour the text as JSON (off for TOON / plain text). */
    /** Syntax colours for this language, or false for plain text. */
    colour: EditorColour;
    wrap: boolean;
    marks?: Map<number, LineMark>;
    ariaDescribedBy?: string;
    /** Dropping a file onto the editor loads it (shows the "Drop the file to load it" overlay). */
    onFileDrop?: (file: File) => void;
}

const LINE_HEIGHT = 24;
const HIGHLIGHT_LIMIT = 200_000; // very large inputs fall back to plain text so typing stays instant
/** Marks spaces (·) and tabs (→) in highlighted HTML, outside its tags; the widths stay the same. */
function showWhitespace(html: string, mode: 'none' | 'trailing' | 'all') {
    if (mode === 'none') return html;
    const mark = (ws: string) =>
        ws
            .replace(/ /g, '<span class="ws">·</span>')
            .replace(/\t/g, '<span class="ws ws-tab">\t</span>');
    if (mode === 'all')
        return html.replace(/(<[^>]*>)|([ \t]+)/g, (m, tag?: string) => tag ?? mark(m));
    // Trailing: the whitespace just before each line's end, past any closing tags
    return html.replace(
        /([ \t]+)((?:<\/[^>]+>)*)(?=\n|$)/g,
        (_, ws: string, tags: string) => mark(ws) + tags,
    );
}

const escapeHtml = (s: string) =>
    s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c] ?? c);
const hasFiles = (e: DragEvent) => e.dataTransfer.types.includes('Files');

/**
 * Editable JSON or XML with syntax colours: a coloured copy of the text sits exactly over a textarea whose
 * own glyphs are transparent, so caret, selection, undo and paste stay native. Line numbers on the left
 * (hidden while wrapping), coloured where Compare found a difference or the JSON has an error.
 */
export const CodeEditor = forwardRef<CodeEditorHandle, CodeEditorProps>(function CodeEditor(
    { id, label, value, onChange, placeholder, colour, wrap, marks, ariaDescribedBy, onFileDrop },
    ref,
) {
    const ta = useRef<HTMLTextAreaElement>(null);
    const layer = useRef<HTMLPreElement>(null);
    const gutter = useRef<HTMLDivElement>(null);
    const [dragging, setDragging] = useState(false);

    useImperativeHandle(ref, () => ({
        focus: () => ta.current?.focus(),
        revealLine(line, col = 1) {
            const el = ta.current;
            if (!el) return;
            const lines = el.value.split('\n');
            const start = lines.slice(0, line - 1).reduce((n, l) => n + l.length + 1, 0);
            el.focus({ preventScroll: true });
            el.setSelectionRange(
                start + Math.max(0, col - 1),
                start + (lines[line - 1] ?? '').length,
            );
            el.scrollTop = Math.max(0, (line - 4) * LINE_HEIGHT);
            const marker = gutter.current?.querySelector(`.gm-err[data-line="${line}"]`);
            if (marker && matchMedia('(prefers-reduced-motion: no-preference)').matches) {
                marker.getAnimations().forEach((animation) => animation.cancel());
                marker.animate(
                    [
                        { backgroundColor: 'rgb(244 63 94 / 0.45)' },
                        { backgroundColor: 'rgb(244 63 94 / 0.14)' },
                    ],
                    { duration: 850, easing: 'ease-out' },
                );
            }
        },
    }));

    const heavy = value.length > HIGHLIGHT_LIMIT;
    const [whitespace] = useSetting('editor-whitespace');
    const [currentLine] = useSetting('editor-current-line');
    const [keyMode] = useSetting('editor-keys');
    const band = useRef<HTMLDivElement>(null);
    const tints = useRef<HTMLDivElement>(null);
    const vim = useRef<VimState>({ normal: false, pending: '' });
    const [normalMode, setNormalMode] = useState(false);
    const html = useMemo(
        () =>
            heavy
                ? ''
                : showWhitespace(
                      colour ? highlight(value, colour) : escapeHtml(value),
                      whitespace as 'none' | 'trailing' | 'all',
                  ) + '\n',
        [value, colour, heavy, whitespace],
    ); // trailing newline keeps the last line's height
    const lineCount = Math.max(1, value.split('\n').length);

    const syncScroll = () => {
        const el = ta.current;
        if (!el) return;
        if (layer.current) {
            // Keep the coloured layer inside the textarea's scrollbars so wrapping and scrolling line up
            layer.current.style.right = `${el.offsetWidth - el.clientWidth}px`;
            layer.current.style.bottom = `${el.offsetHeight - el.clientHeight}px`;
            layer.current.scrollTop = el.scrollTop;
            layer.current.scrollLeft = el.scrollLeft;
        }
        if (gutter.current) gutter.current.scrollTop = el.scrollTop;
        if (tints.current) tints.current.style.transform = `translateY(${-el.scrollTop}px)`;
        placeBand();
    };
    /** The current-line band follows the caret's line (not drawn while wrapping, where a line can span rows). */
    const placeBand = () => {
        const el = ta.current;
        const b = band.current;
        if (!el || !b) return;
        const line = el.value.slice(0, el.selectionStart).split('\n').length - 1;
        const lh = parseFloat(getComputedStyle(el).lineHeight) || LINE_HEIGHT;
        b.style.height = `${lh}px`;
        b.style.transform = `translateY(${12 + line * lh - el.scrollTop}px)`;
        b.hidden = document.activeElement !== el;
    };
    useLayoutEffect(syncScroll, [value, wrap, heavy]);
    useLayoutEffect(() => {
        const el = ta.current;
        if (!el) return;
        const ro = new ResizeObserver(() => syncScroll());
        ro.observe(el);
        return () => ro.disconnect();
    }, []);

    const redirectFile = useFileRouting();
    const dragProps = onFileDrop
        ? {
              onDragEnter: (e: DragEvent) => {
                  if (!hasFiles(e)) return;
                  e.preventDefault();
                  setDragging(true);
              },
              onDragOver: (e: DragEvent) => {
                  if (!hasFiles(e)) return;
                  e.preventDefault();
                  setDragging(true);
              },
              onDragLeave: (e: DragEvent) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
              },
              onDrop: (e: DragEvent) => {
                  setDragging(false);
                  const f = e.dataTransfer.files[0];
                  if (!f) return;
                  e.preventDefault();
                  void redirectFile(f).then((redirected) => {
                      if (!redirected) onFileDrop(f);
                  });
              },
          }
        : {};

    return (
        <div className="relative flex min-h-0 flex-1" {...dragProps}>
            {!wrap && (
                <div
                    ref={gutter}
                    aria-hidden
                    className="w-11 shrink-0 overflow-hidden border-r border-slate-100 bg-slate-50 py-3 pr-2 text-right [font-family:var(--editor-font,var(--font-mono))] text-xs leading-(--editor-lh,1.5rem) whitespace-pre text-slate-400 select-none dark:border-white/5 dark:bg-white/[0.02] dark:text-slate-500"
                >
                    {Array.from({ length: lineCount }, (_, i) => {
                        const mark = marks?.get(i + 1);
                        return mark ? (
                            <span key={i}>
                                {/* Same kind on the line above/below: join into one block (rounded only at its ends) */}
                                <span
                                    data-line={i + 1}
                                    className={cn(
                                        'gm',
                                        `gm-${mark}`,
                                        marks?.get(i) === mark && 'gm-join-up',
                                        marks?.get(i + 2) === mark && 'gm-join-down',
                                    )}
                                >
                                    {i + 1}
                                </span>
                                {'\n'}
                            </span>
                        ) : (
                            `${i + 1}\n`
                        );
                    })}
                </div>
            )}
            <div className="relative min-w-0 flex-1">
                <label htmlFor={id} className="sr-only">
                    {label}
                </label>
                {/* Compare: whole lines tinted by what changed (the gutter keeps the marks) */}
                {!wrap && marks && (
                    <div
                        ref={tints}
                        aria-hidden
                        className="pointer-events-none absolute inset-x-0 top-0"
                    >
                        {[...marks].map(
                            ([line, mark]) =>
                                mark !== 'err' && (
                                    <div
                                        key={line}
                                        className={cn('absolute inset-x-0', TINT[mark])}
                                        style={{
                                            top: `calc(12px + ${line - 1} * var(--editor-lh, 1.5rem))`,
                                            height: 'var(--editor-lh, 1.5rem)',
                                        }}
                                    />
                                ),
                        )}
                    </div>
                )}
                <textarea
                    ref={ta}
                    id={id}
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    onScroll={syncScroll}
                    onSelect={placeBand}
                    onFocus={placeBand}
                    onBlur={placeBand}
                    onKeyDown={(e) => {
                        const el = e.currentTarget;
                        if (keyMode !== 'default' && el.selectionStart === el.selectionEnd) {
                            const name =
                                (e.ctrlKey && !e.metaKey ? 'C-' : e.altKey ? 'M-' : '') +
                                (e.ctrlKey || e.altKey ? e.key.toLowerCase() : e.key);
                            const done = !e.metaKey
                                ? applyKey(
                                      keyMode as KeyMode,
                                      name,
                                      { value: el.value, at: el.selectionStart },
                                      vim.current,
                                  )
                                : undefined;
                            setNormalMode(keyMode === 'vim' && vim.current.normal);
                            if (done) {
                                e.preventDefault();
                                if (done.value !== undefined && done.value !== el.value) {
                                    el.value = done.value;
                                    onChange(done.value);
                                }
                                el.setSelectionRange(done.at, done.at);
                                placeBand();
                                return;
                            }
                        }
                        if (e.key === 'Tab' && !e.shiftKey && !e.metaKey && !e.ctrlKey) {
                            e.preventDefault();
                            const indent = readSetting('editor-indent') === 'tabs' ? '\t' : '  ';
                            el.setRangeText(indent, el.selectionStart, el.selectionEnd, 'end');
                            onChange(el.value);
                            return;
                        }
                        if (
                            e.metaKey ||
                            e.ctrlKey ||
                            e.altKey ||
                            !readSetting('editor-close-brackets')
                        )
                            return;
                        const { selectionStart: from, selectionEnd: to } = el;
                        const next = el.value[to];
                        // Typing the closing character that's already there steps over it
                        if (from === to && next === e.key && CLOSERS.has(e.key)) {
                            e.preventDefault();
                            el.setSelectionRange(to + 1, to + 1);
                            return;
                        }
                        const close = PAIRS[e.key];
                        // Quotes pair only between words, not inside one (it's, don't)
                        const quote = e.key === close;
                        if (!close || (quote && /\w/.test(el.value[from - 1] ?? ''))) return;
                        if (from === to && next && /\w/.test(next)) return;
                        e.preventDefault();
                        const inner = el.value.slice(from, to);
                        el.setRangeText(e.key + inner + close, from, to, 'end');
                        el.setSelectionRange(from + 1, from + 1 + inner.length);
                        onChange(el.value);
                    }}
                    onPaste={(e) => {
                        if (colour !== 'json' || !readSetting('editor-format-json')) return;
                        const text = e.clipboardData.getData('text/plain');
                        let pretty: string;
                        try {
                            pretty = JSON.stringify(JSON.parse(text), null, 2);
                        } catch {
                            return; // not JSON on its own: paste it as it is
                        }
                        e.preventDefault();
                        const el = e.currentTarget;
                        el.setRangeText(pretty, el.selectionStart, el.selectionEnd, 'end');
                        onChange(el.value);
                    }}
                    spellCheck={false}
                    autoComplete="off"
                    autoCapitalize="off"
                    aria-describedby={ariaDescribedBy}
                    placeholder={placeholder}
                    className={cn(
                        'editor-area absolute inset-0 h-full w-full overflow-auto bg-transparent px-3 py-3 [font-family:var(--editor-font,var(--font-mono))] text-[13px] leading-(--editor-lh,1.5rem) [font-variant-ligatures:var(--editor-liga,none)] text-slate-800 outline-none placeholder:text-slate-400 dark:text-slate-100',
                        wrap && 'wrap',
                        !heavy && 'has-hl',
                    )}
                />
                {currentLine && !wrap && (
                    <div
                        ref={band}
                        aria-hidden
                        hidden
                        className="pointer-events-none absolute inset-x-0 top-0 bg-slate-500/[0.06] dark:bg-white/[0.04]"
                    />
                )}
                {normalMode && (
                    <span className="pointer-events-none absolute right-2 bottom-2 z-[2] rounded bg-surface-2 px-1.5 font-mono text-[10px] text-subtle">
                        NORMAL
                    </span>
                )}
                {!heavy && (
                    <pre
                        ref={layer}
                        aria-hidden
                        className={cn(
                            'editor-hl pointer-events-none absolute inset-0 z-[1] m-0 overflow-hidden bg-transparent px-3 py-3 [font-family:var(--editor-font,var(--font-mono))] text-[13px] leading-(--editor-lh,1.5rem) [font-variant-ligatures:var(--editor-liga,none)]',
                            wrap && 'wrap',
                        )}
                        // Escaped by highlight / escapeHtml above
                        dangerouslySetInnerHTML={{ __html: html }}
                    />
                )}
            </div>
            {dragging && (
                <div
                    id="drop-overlay"
                    className="pointer-events-none absolute inset-2 z-[2] grid place-items-center rounded-lg border-2 border-dashed border-brand-500 bg-brand-50/90 text-brand-700 dark:bg-brand-950/90 dark:text-brand-300"
                >
                    <div className="text-center">
                        <HugeiconsIcon icon={InboxDownloadIcon} size={30} className="mx-auto" />
                        <p className="mt-2 text-sm font-medium">Drop the file to load it</p>
                    </div>
                </div>
            )}
        </div>
    );
});

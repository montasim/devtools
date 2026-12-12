import { useEffect, useRef, useState, type ReactNode } from 'react';

import { cn } from '@/lib/utils';

/** A file in the playground's explorer. */
export interface ExplorerFile {
    id: string;
    name: string;
    /** Has code (a dot, like an editor's modified mark). */
    filled: boolean;
    tone: string;
}

/** The explorer column: the page's files; selecting one opens it in the editor. */
export function Explorer({
    files,
    active,
    onOpen,
    children,
}: {
    files: ExplorerFile[];
    active: string;
    onOpen: (id: string) => void;
    /** More sections under the files (Libraries, Outline). */
    children?: ReactNode;
}) {
    return (
        <nav
            aria-label="Explorer"
            className="hidden w-44 shrink-0 flex-col overflow-y-auto border-r border-line bg-surface text-xs lg:flex"
        >
            <p className="m-0 flex h-11 items-center px-3 text-[11px] font-semibold tracking-wide text-subtle uppercase">
                Explorer
            </p>
            {files.map((file) => (
                <button
                    key={file.id}
                    type="button"
                    aria-current={file.id === active || undefined}
                    onClick={() => onOpen(file.id)}
                    className={cn(
                        'flex items-center gap-2 px-3 py-1.5 text-left hover:bg-surface-2',
                        file.id === active && 'bg-surface-2 font-medium text-ink',
                    )}
                >
                    <span aria-hidden className={cn('size-2 rounded-sm', file.tone)} />
                    <span className="min-w-0 flex-1 truncate font-mono">{file.name}</span>
                    {file.filled && (
                        <span
                            aria-label="Has code"
                            className="size-1.5 rounded-full bg-brand-500"
                        />
                    )}
                </button>
            ))}
            {children}
        </nav>
    );
}

/**
 * The minimap beside the editor: the whole text in miniature with the visible part outlined.
 * Selecting a spot scrolls the editor there.
 */
export function WithMinimap({
    text,
    children,
    onCaret,
    jump: jumpTo,
}: {
    text: string;
    children: ReactNode;
    /** Line and column of the caret (1-based), as it moves. */
    onCaret?: (caret: Caret) => void;
    /** Set to a line to put the caret there (Outline). */
    jump?: { line: number };
}) {
    const host = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const area = host.current?.querySelector('textarea');
        if (!area || !onCaret) return;
        const report = () => onCaret(caretAt(area.value, area.selectionStart));
        report();
        const events = ['keyup', 'click', 'input', 'select', 'focus'] as const;
        events.forEach((name) => area.addEventListener(name, report));
        return () => events.forEach((name) => area.removeEventListener(name, report));
    }, [onCaret, text]);
    useEffect(() => {
        const area = host.current?.querySelector('textarea');
        if (!area || !jumpTo) return;
        const lines = area.value.split('\n');
        const at = lines.slice(0, jumpTo.line - 1).reduce((sum, line) => sum + line.length + 1, 0);
        area.focus();
        area.setSelectionRange(at, at);
        const lineHeight = parseFloat(getComputedStyle(area).lineHeight) || 20;
        area.scrollTop = Math.max(0, (jumpTo.line - 4) * lineHeight);
        onCaret?.({ line: jumpTo.line, col: 1 });
    }, [jumpTo, onCaret]);
    const [view, setView] = useState({ top: 0, height: 1 });
    useEffect(() => {
        const area = host.current?.querySelector('textarea');
        if (!area) return;
        const sync = () =>
            setView({
                top: area.scrollTop / Math.max(1, area.scrollHeight),
                height: Math.min(1, area.clientHeight / Math.max(1, area.scrollHeight)),
            });
        sync();
        area.addEventListener('scroll', sync);
        const resize = new ResizeObserver(sync);
        resize.observe(area);
        return () => {
            area.removeEventListener('scroll', sync);
            resize.disconnect();
        };
    }, [text]);
    const jump = (ratio: number) => {
        const area = host.current?.querySelector('textarea');
        if (area) area.scrollTop = ratio * area.scrollHeight - area.clientHeight / 2;
    };
    return (
        <div ref={host} className="flex min-h-0 min-w-0 flex-1">
            {children}
            <div
                aria-hidden
                onClick={(event) => {
                    const box = event.currentTarget.getBoundingClientRect();
                    jump((event.clientY - box.top) / box.height);
                }}
                className="relative hidden w-16 shrink-0 cursor-pointer overflow-hidden border-l border-line bg-surface pt-11 md:block"
            >
                <pre className="m-0 px-1.5 font-mono text-[2px] leading-[3px] whitespace-pre text-subtle select-none">
                    {text}
                </pre>
                {text && (
                    <span
                        className="pointer-events-none absolute inset-x-0 bg-ink/10"
                        style={{
                            top: `calc(2.75rem + ${view.top} * (100% - 2.75rem))`,
                            height: `calc(${view.height} * (100% - 2.75rem))`,
                        }}
                    />
                )}
            </div>
        </div>
    );
}

export interface Caret {
    line: number;
    col: number;
}

/** The 1-based line and column of an offset in a text. */
export function caretAt(text: string, offset: number): Caret {
    const before = text.slice(0, offset).split('\n');
    return { line: before.length, col: before.at(-1)!.length + 1 };
}

export interface Symbol {
    name: string;
    line: number;
}

/**
 * A file's top-level names: JavaScript declarations, CSS selectors, HTML ids. Line-based and
 * forgiving; it lists, it doesn't parse.
 */
export function outline(text: string, kind: 'html' | 'css' | 'js'): Symbol[] {
    const pattern = {
        js: /^\s{0,4}(?:export\s+)?(?:async\s+)?(?:function\*?\s+([\w$]+)|(?:const|let|var|class)\s+([\w$]+))/,
        css: /^\s{0,4}([^\s{@}/][^{]*?)\s*\{/,
        html: /\bid=["']([^"']+)["']/,
    }[kind];
    return text.split('\n').flatMap((line, index) => {
        const match = line.match(pattern);
        const name = match?.[1] ?? match?.[2];
        return name ? [{ name: name.trim(), line: index + 1 }] : [];
    });
}

// Self-check: declarations, selectors, ids, and the caret
console.assert(
    outline('let count = 0;\nconst btn = 1;\nfunction go() {}', 'js')
        .map((s) => s.name)
        .join() === 'count,btn,go' &&
        outline('body {\n}\n.card, .box {', 'css')[1].name === '.card, .box' &&
        outline('<main id="app">', 'html')[0].name === 'app' &&
        caretAt('ab\ncd', 4).line === 2 &&
        caretAt('ab\ncd', 4).col === 2,
    'code-chrome outline',
);

/** An explorer section: a small heading and its rows. */
export function ExplorerSection({ title, children }: { title: string; children: ReactNode }) {
    return (
        <section className="mt-3">
            <p className="m-0 px-3 pb-1 text-[11px] font-semibold tracking-wide text-subtle uppercase">
                {title}
            </p>
            {children}
        </section>
    );
}

/** Outline rows; selecting one puts the caret on its line. */
export function OutlineList({
    symbols,
    onJump,
}: {
    symbols: Symbol[];
    onJump: (line: number) => void;
}) {
    if (!symbols.length) return <p className="m-0 px-3 text-subtle">Nothing named yet</p>;
    return (
        <>
            {symbols.slice(0, 40).map((symbol) => (
                <button
                    key={symbol.line + symbol.name}
                    type="button"
                    onClick={() => onJump(symbol.line)}
                    className="block w-full truncate px-3 py-1 text-left font-mono hover:bg-surface-2"
                    title={`Line ${symbol.line}`}
                >
                    {symbol.name}
                </button>
            ))}
        </>
    );
}

/** "+ Add from a CDN": an https address to a script or stylesheet, added to the page. */
export function AddLibrary({ onAdd }: { onAdd: (url: string) => void }) {
    const [open, setOpen] = useState(false);
    const [url, setUrl] = useState('');
    const valid = /^https:\/\/\S+$/.test(url.trim());
    if (!open)
        return (
            <button
                type="button"
                onClick={() => setOpen(true)}
                className="block w-full px-3 py-1 text-left text-subtle hover:bg-surface-2 hover:text-ink"
            >
                + Add from a CDN
            </button>
        );
    return (
        <form
            className="grid gap-1 px-3"
            onSubmit={(event) => {
                event.preventDefault();
                if (!valid) return;
                onAdd(url.trim());
                setUrl('');
                setOpen(false);
            }}
        >
            <input
                autoFocus
                aria-label="Library address"
                placeholder="https://cdn…/lib.js"
                value={url}
                onChange={(event) => setUrl(event.target.value)}
                onKeyDown={(event) => event.key === 'Escape' && setOpen(false)}
                className="h-7 rounded border border-line bg-surface px-1.5 font-mono text-[11px]"
            />
            <span className="text-[11px] text-subtle">
                {url && !valid
                    ? 'Use an https:// address'
                    : 'Enter adds a script or stylesheet tag'}
            </span>
        </form>
    );
}

/** The tag for a library address: a stylesheet link for .css, else a script. */
export const libraryTag = (url: string) =>
    /\.css(?:[?#]|$)/i.test(url)
        ? `<link rel="stylesheet" href="${url}">`
        : `<script src="${url}"></script>`;

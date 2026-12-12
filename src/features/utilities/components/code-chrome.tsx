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
}: {
    files: ExplorerFile[];
    active: string;
    onOpen: (id: string) => void;
}) {
    return (
        <nav
            aria-label="Explorer"
            className="hidden w-40 shrink-0 flex-col border-r border-line bg-surface text-xs lg:flex"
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
        </nav>
    );
}

/**
 * The minimap beside the editor: the whole text in miniature with the visible part outlined.
 * Selecting a spot scrolls the editor there.
 */
export function WithMinimap({ text, children }: { text: string; children: ReactNode }) {
    const host = useRef<HTMLDivElement>(null);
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

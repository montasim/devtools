import { Copy01Icon, Tick02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import type { ChatViewProps } from '@/features/ai/workspace/chat-views';
import { useCopy } from '@/hooks/use-copy';
import { cn } from '@/lib/utils';

import { ChatFrame } from './chat-frame';

export function Distribution({
    title,
    data,
}: {
    title: string;
    data: { name: string; value: number }[];
}) {
    const max = Math.max(1, ...data.map(({ value }) => value));
    return (
        <section className="min-w-0 space-y-2">
            <h3 className="text-sm font-semibold">{title}</h3>
            {data.map(({ name, value }) => (
                <div
                    key={name}
                    className="grid grid-cols-[minmax(0,1fr)_minmax(40px,1fr)_auto] items-center gap-2 text-xs"
                >
                    <span>{name}</span>
                    <meter aria-label={name} min={0} max={max} value={value} className="w-full" />
                    <span className="text-right font-mono tabular-nums">
                        {value.toLocaleString('en-US')}
                    </span>
                </div>
            ))}
        </section>
    );
}

/** One entry: the whole tile copies it, with a tick for a moment. Common passwords show their rank. */
export function Tile({ value, rank, meta }: { value: string; rank?: number; meta: string }) {
    const { copy, copied } = useCopy();
    return (
        <button
            type="button"
            title={`Copy “${value}” · ${meta}`}
            onClick={() => void copy(value, `Copied “${value}”`)}
            className={cn(
                'sec-tile group flex h-[52px] min-w-0 items-center gap-2.5 rounded-lg border px-3 text-left',
                copied
                    ? 'border-brand-300 bg-brand-50 dark:border-brand-500/40 dark:bg-brand-500/10'
                    : 'border-slate-200 bg-white hover:border-slate-300 dark:border-white/10 dark:bg-zinc-900 dark:hover:border-white/20',
            )}
        >
            <span className="min-w-0 flex-1">
                <span className="block truncate font-mono text-sm text-slate-900 dark:text-slate-100">
                    {value}
                </span>
                <span className="block truncate text-[11px] text-slate-500 dark:text-slate-400">
                    {copied ? 'Copied' : meta}
                </span>
            </span>
            {/* The corner shows the rank; hovering swaps it for the copy icon, copying for a tick */}
            <span className="grid shrink-0 place-items-end self-start pt-0.5 *:col-start-1 *:row-start-1">
                {rank !== undefined && !copied && (
                    <span className="font-mono text-[10px] text-slate-400 tabular-nums transition-opacity group-hover:opacity-0 group-focus-visible:opacity-0">
                        #{rank.toLocaleString('en-US')}
                    </span>
                )}
                <HugeiconsIcon
                    icon={copied ? Tick02Icon : Copy01Icon}
                    size={14}
                    className={cn(
                        'transition-opacity',
                        copied
                            ? 'sec-pop text-brand-600 dark:text-brand-400'
                            : 'text-slate-400 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100',
                    )}
                />
            </span>
        </button>
    );
}

type Entry = { rank?: number; password?: string; word?: string; category: string; length: number };

/** Chat: a page of common passwords or passphrase words, as the page's tiles, and how the matches split by length. */
export default function SamplesChatView({
    data,
}: ChatViewProps<{
    total: number;
    lengths: Record<string, number>;
    passwords?: Entry[];
    words?: Entry[];
}>) {
    const entries = data.passwords ?? data.words ?? [];
    const words = !data.passwords;
    return (
        <ChatFrame className="grid gap-4 p-4">
            <p className="text-sm text-slate-600 dark:text-slate-300">
                {data.total.toLocaleString('en-US')} {data.total === 1 ? 'match' : 'matches'}
                {entries.length < data.total && ` · the first ${entries.length} shown`}
            </p>
            {entries.length > 0 && (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {entries.map((e) => (
                        <Tile
                            key={e.password ?? e.word}
                            value={(e.password ?? e.word)!}
                            rank={e.rank}
                            meta={
                                words
                                    ? `${e.length} letters`
                                    : `${e.length} characters · ${e.category}`
                            }
                        />
                    ))}
                </div>
            )}
            <Distribution
                title="Matches by length"
                data={Object.entries(data.lengths).map(([name, value]) => ({ name, value }))}
            />
        </ChatFrame>
    );
}

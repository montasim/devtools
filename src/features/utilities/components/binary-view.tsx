import { AlertCircleIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useMemo, useState } from 'react';

import { Segmented } from '@/components/ui/segmented';
import { ChatFrame } from '@/features/ai/workspace/chat-views/data-frame';
import type { ChatViewProps } from '@/features/ai/workspace/chat-views/types';
import { TreeView } from '@/features/json/components/result/tree-view';
import type { Json } from '@/features/json/engine';
import { formatBytes } from '@/features/json/engine/inspect';
import { cn } from '@/lib/utils';

import { byteOwners, type Span } from '../binary';

export const HEAD =
    'border-b border-slate-200 px-4 py-2 text-xs text-slate-500 dark:border-white/10 dark:text-slate-400';

export function Notes({ notes }: { notes: string[] }) {
    if (!notes.length) return null;
    return (
        <section aria-label="Notes" className="border-b border-slate-200 dark:border-white/10">
            <ul className="sec-cascade divide-y divide-slate-100 dark:divide-white/5">
                {notes.map((n) => (
                    <li
                        key={n}
                        className="sec-row flex items-start gap-2 bg-amber-50/60 px-4 py-2 text-sm dark:bg-amber-500/5"
                    >
                        <HugeiconsIcon
                            icon={AlertCircleIcon}
                            size={15}
                            className="mt-0.5 shrink-0 text-amber-500"
                        />
                        <span className="min-w-0 break-words">{n}</span>
                    </li>
                ))}
            </ul>
        </section>
    );
}

/** How many bytes the map shows; the JSON view has all of them. */
const MAP_LIMIT = 4096;

const TONES = {
    text: 'text-emerald-700 dark:text-emerald-300',
    number: 'text-sky-700 dark:text-sky-300',
    bytes: 'text-amber-700 dark:text-amber-300',
    other: 'text-violet-700 dark:text-violet-300',
    structure: 'text-slate-500 dark:text-slate-400',
} as const;
const LEGEND: [keyof typeof TONES, string][] = [
    ['structure', 'Structure'],
    ['text', 'Text'],
    ['number', 'Number'],
    ['bytes', 'Bytes'],
    ['other', 'Other'],
];

function tone(kind: string): keyof typeof TONES {
    if (/str|text/.test(kind)) return 'text';
    if (/array|map|message|group|tag|ext/.test(kind)) return 'structure';
    if (/bin|bytes/.test(kind)) return 'bytes';
    if (/nil|null|true|false|undefined|simple|empty/.test(kind)) return 'other';
    return 'number';
}

/** A hex dump where pointing at a byte lights up every byte of the value it belongs to. */
export function ByteMap({ bytes, spans }: { bytes: Uint8Array; spans: Span[] }) {
    const shown = Math.min(bytes.length, MAP_LIMIT);
    const owners = useMemo(() => byteOwners(spans, shown), [spans, shown]);
    const [active, setActive] = useState<number | null>(null);
    const span = active === null ? null : spans[active];
    const rows = Math.ceil(shown / 16);
    const pick = (e: React.SyntheticEvent) => {
        const i = Number((e.target as HTMLElement).dataset.i);
        if (Number.isInteger(i) && owners[i] >= 0) setActive(owners[i]);
    };
    return (
        <div className="sec-swap">
            <div className={cn(HEAD, 'flex flex-wrap items-center gap-x-3 gap-y-1')}>
                {LEGEND.map(([t, label]) => (
                    <span key={t} className={cn('font-medium', TONES[t])}>
                        {label}
                    </span>
                ))}
                {bytes.length > MAP_LIMIT && (
                    <span className="ml-auto">
                        First {formatBytes(MAP_LIMIT)} of {formatBytes(bytes.length)}
                    </span>
                )}
            </div>
            <p aria-live="polite" className="min-h-9 px-4 py-2 font-mono text-xs break-words">
                {span ? (
                    <>
                        <span className="font-semibold">{span.path}</span>
                        <span className="text-slate-500 dark:text-slate-400">
                            {' '}
                            · {span.kind} · bytes {span.start}–{span.end - 1} (
                            {span.end - span.start} B)
                        </span>
                    </>
                ) : (
                    <span className="font-sans text-slate-500 dark:text-slate-400">
                        Point at a byte to see which value it belongs to.
                    </span>
                )}
            </p>
            <div
                className="overflow-x-auto px-4 pb-4 font-mono text-xs leading-6"
                onMouseOver={pick}
                onClick={pick}
            >
                {Array.from({ length: rows }, (_, row) => {
                    const from = row * 16;
                    const cells = Array.from(
                        { length: Math.min(16, shown - from) },
                        (_, k) => from + k,
                    );
                    return (
                        <div key={row} className="flex w-max gap-4">
                            <span className="text-slate-400 select-none dark:text-slate-500">
                                {from.toString(16).padStart(6, '0')}
                            </span>
                            <span className="flex">
                                {cells.map((i) => {
                                    const o = owners[i];
                                    const s = o >= 0 ? spans[o] : null;
                                    const head = s ? i < s.start + s.head : false;
                                    const lit = s !== null && o === active;
                                    return (
                                        <span
                                            key={i}
                                            data-i={i}
                                            className={cn(
                                                'cursor-default rounded-sm px-[3px]',
                                                s ? TONES[tone(s.kind)] : 'text-slate-400',
                                                head && 'opacity-60',
                                                lit &&
                                                    'bg-brand-100 opacity-100 dark:bg-brand-500/25',
                                                (i - from) % 8 === 7 && 'mr-2',
                                            )}
                                        >
                                            {bytes[i].toString(16).padStart(2, '0')}
                                        </span>
                                    );
                                })}
                            </span>
                            <span aria-hidden className="text-slate-400 dark:text-slate-500">
                                {cells
                                    .map((i) =>
                                        bytes[i] >= 32 && bytes[i] < 127
                                            ? String.fromCharCode(bytes[i])
                                            : '·',
                                    )
                                    .join('')}
                            </span>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

export const byteCount = (n: number) =>
    n < 1024
        ? `${n} byte${n === 1 ? '' : 's'}`
        : `${formatBytes(n)} · ${n.toLocaleString('en')} bytes`;

const fromHex = (hex: string) =>
    Uint8Array.from({ length: hex.length / 2 }, (_, i) =>
        parseInt(hex.slice(i * 2, i * 2 + 2), 16),
    );

/** The AI Workspace chat's view of decoded bytes: the page's notes, then its tree or byte map. */
export default function DecodeChatView({
    data,
}: ChatViewProps<{ value: Json; notes: string[]; spans?: Span[]; hex?: string }>) {
    const [view, setView] = useState<'tree' | 'bytes'>('tree');
    return (
        <ChatFrame>
            <Notes notes={data.notes} />
            {data.spans && data.hex !== undefined && (
                <div className="border-b border-slate-200 px-4 py-2 dark:border-white/10">
                    <Segmented
                        variant="options"
                        ariaLabel="Show"
                        value={view}
                        onChange={setView}
                        items={[
                            { value: 'tree', label: 'Tree' },
                            { value: 'bytes', label: 'Bytes' },
                        ]}
                    />
                </div>
            )}
            {view === 'bytes' && data.spans && data.hex !== undefined ? (
                <ByteMap bytes={fromHex(data.hex)} spans={data.spans} />
            ) : (
                <div className="p-3">
                    <TreeView value={data.value} />
                </div>
            )}
        </ChatFrame>
    );
}

/** The AI Workspace chat's view of encoded bytes: their size and the page's byte map. */
export function EncodeChatView({ data }: ChatViewProps<{ hex: string; spans?: Span[] }>) {
    const bytes = fromHex(data.hex);
    return (
        <ChatFrame>
            <p className={HEAD}>{byteCount(bytes.length)}</p>
            {data.spans && <ByteMap bytes={bytes} spans={data.spans} />}
        </ChatFrame>
    );
}

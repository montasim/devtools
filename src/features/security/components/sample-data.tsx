import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Copy01Icon, DatabaseIcon, Search01Icon, Tick02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import wordList from '@legacy/passphrase/utils/wordlist.json';
import wordStats from '@legacy/passphrase/data/stats.json';
import passwords from '@legacy/password/data/common-passwords.json';
import passwordStats from '@legacy/password/data/password-stats.json';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { PaneDivider } from '@/features/json/components/editor-panel';
import { BOX, FIELD } from '@/features/json/components/quick-input';
import { StatCard } from '@/features/json/components/result/stat-card';
import { useVirtualRows } from '@/features/json/components/result/use-virtual-rows';
import { useCopy } from '@/hooks/use-copy';
import { cn } from '@/lib/utils';

import type { Operation, Report } from './security-workspace';
import { Bar, BarSelect, Card, DownloadAction, Empty } from './security-ui';

const wordLengths = [
    [3, 'Short (1–3)'],
    [5, 'Medium (4–5)'],
    [7, 'Standard (6–7)'],
    [9, 'Long (8–9)'],
    [12, 'Extended (10–12)'],
    [Infinity, 'Maximum (13+)'],
] as const;
const passwordLengths = [
    [5, '≤ 5 characters'],
    [8, '6–8 characters'],
    [Infinity, '9+ characters'],
] as const;
const letterChoices = [
    { value: 'all', label: 'All letters' },
    ...[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map((label) => ({ value: label.toLowerCase(), label })),
];
/** Every tile row is this tall (tile + gap), so the list can be virtualized without measuring. */
const ROW = 64;

function passwordCategory(value: string) {
    if (/[^A-Za-z0-9]/.test(value)) return 'Has special characters';
    if (/\d/.test(value)) return /[A-Za-z]/.test(value) ? 'Alphanumeric' : 'Numeric only';
    if (/[a-z]/.test(value)) return /[A-Z]/.test(value) ? 'Mixed case alpha' : 'Lowercase alpha';
    return 'Other';
}

function Distribution({ title, data }: { title: string; data: { name: string; value: number }[] }) {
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
function Tile({ value, rank, meta }: { value: string; rank?: number; meta: string }) {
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

/** The matches as tiles, 2–6 to a row by width; only the rows in view are on the page. */
function TileGrid({
    data,
    indexes,
    ranked,
    describe,
}: {
    data: readonly string[];
    indexes: number[];
    ranked: boolean;
    describe: (value: string) => string;
}) {
    // Reads the virtualizer while rendering: React Compiler must not memoize this component (stale rows)
    'use no memo';
    const [cols, setCols] = useState(2);
    const { ref, virtualizer, width } = useVirtualRows({
        count: Math.ceil(indexes.length / cols),
        estimateSize: () => ROW,
        overscan: 4,
    });
    const fit = width >= 1280 ? 6 : width >= 1000 ? 5 : width >= 760 ? 4 : width >= 480 ? 3 : 2;
    if (width && fit !== cols) setCols(fit);
    const margin = virtualizer.options.scrollMargin;
    return (
        <div className="p-4">
            <div ref={ref} className="relative" style={{ height: virtualizer.getTotalSize() }}>
                {virtualizer.getVirtualItems().map((row) => (
                    <div
                        key={row.key}
                        className="absolute inset-x-0 top-0 grid gap-3"
                        style={{
                            gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
                            transform: `translateY(${row.start - margin}px)`,
                        }}
                    >
                        {indexes.slice(row.index * cols, row.index * cols + cols).map((i) => (
                            <Tile
                                key={i}
                                value={data[i]}
                                rank={ranked ? i + 1 : undefined}
                                meta={
                                    ranked
                                        ? `${data[i].length} characters · ${describe(data[i])}`
                                        : `${data[i].length} letters`
                                }
                            />
                        ))}
                    </div>
                ))}
            </div>
        </div>
    );
}

/** How many matches a saved or shared list keeps (the whole list is in Export). */
const SAVE_LIMIT = 1000;

/** What Save / Share keep: the search and filters, then the first matches with rank and description. */
function listReport(
    words: boolean,
    data: readonly string[],
    indexes: number[],
    filters: { query: string; length: string; letter: string },
): Report {
    const describe = (value: string) =>
        words
            ? `${value.length} letters`
            : `${value.length} characters · ${passwordCategory(value)}`;
    const kept = indexes.slice(0, SAVE_LIMIT);
    const what = words ? 'Passphrase word list' : 'Common passwords';
    const filterLine = [
        filters.query ? `Search: “${filters.query}”` : 'No search',
        `Length: ${filters.length === 'all' ? 'All lengths' : filters.length}`,
        ...(words
            ? [
                  `Starts with: ${filters.letter === 'all' ? 'Any letter' : filters.letter.toUpperCase()}`,
              ]
            : []),
    ].join(' · ');
    const countLine = `${indexes.length.toLocaleString('en-US')} matches${indexes.length > SAVE_LIMIT ? ` (the first ${SAVE_LIMIT.toLocaleString('en-US')} are listed)` : ''}`;
    const cards = kept.map((i) => ({
        label: words ? data[i] : `#${i + 1}`,
        text: data[i],
        detail: describe(data[i]),
    }));
    return {
        cards,
        text: [
            what,
            filterLine,
            countLine,
            '',
            ...kept.map((i) =>
                words
                    ? `${data[i]}\t${describe(data[i])}`
                    : `#${i + 1}\t${data[i]}\t${describe(data[i])}`,
            ),
        ].join('\n'),
    };
}

export default function SampleData({ words, operation }: { words: boolean; operation: Operation }) {
    const [search, setSearch] = useState('');
    const query = useDeferredValue(search.trim().toLowerCase());
    const [length, setLength] = useState('all');
    const [letter, setLetter] = useState('all');
    const [exportFormat, setExportFormat] = useState('txt');
    const data = words ? wordList : passwords;
    const lengths = words ? wordLengths : passwordLengths;
    const lengthOf = (value: string) => lengths.find(([max]) => value.length <= max)![1];

    // Indexes, not values: a password's place in the list is its popularity rank
    const matches = useMemo(() => {
        const counts: Record<string, number> = {};
        const indexes: number[] = [];
        data.forEach((value, index) => {
            if (
                (query && !value.toLowerCase().includes(query)) ||
                (words && letter !== 'all' && !value.startsWith(letter))
            )
                return;
            const category = lengths.find(([max]) => value.length <= max)![1];
            counts[category] = (counts[category] ?? 0) + 1;
            if (length === 'all' || length === category) indexes.push(index);
        });
        return { counts, indexes };
    }, [data, length, lengths, letter, query, words]);

    const entryLabel = words ? 'Word' : 'Password';
    const stats = words ? wordStats : passwordStats;
    const describe = (value: string) => (words ? lengthOf(value) : passwordCategory(value));
    const exportData = () =>
        exportFormat === 'txt'
            ? matches.indexes
                  .map((i) => [data[i], describe(data[i]), data[i].length].join('\t'))
                  .join('\n')
            : JSON.stringify(
                  matches.indexes.map((i) => ({
                      ...(!words && { rank: i + 1 }),
                      [entryLabel.toLowerCase()]: data[i],
                      category: describe(data[i]),
                      length: data[i].length,
                  })),
                  null,
                  2,
              );
    const count = matches.indexes.length;

    // Save / Share follow the search and filters (nothing to keep when nothing matches)
    const { publish } = operation;
    useEffect(() => {
        publish(
            matches.indexes.length
                ? listReport(words, data, matches.indexes, { query, length, letter })
                : undefined,
        );
    }, [data, length, letter, matches.indexes, publish, query, words]);

    return (
        <Dialog>
            <Card label={words ? 'Passphrase word list' : 'Common passwords'}>
                <Bar
                    className="gap-x-3"
                    actions={
                        <>
                            <span
                                className="mr-1 text-xs whitespace-nowrap text-slate-500 tabular-nums"
                                aria-live="polite"
                            >
                                {count.toLocaleString('en-US')} {count === 1 ? 'match' : 'matches'}
                            </span>
                            <DialogTrigger asChild>
                                <Button
                                    variant="primary"
                                    size="sm"
                                    className="px-3"
                                    aria-label="Statistics"
                                    title="Statistics"
                                >
                                    <HugeiconsIcon icon={DatabaseIcon} size={14} />
                                    <span className="hidden sm:inline">Statistics</span>
                                </Button>
                            </DialogTrigger>
                            <PaneDivider />
                            <BarSelect
                                label="Export as"
                                value={exportFormat}
                                onChange={setExportFormat}
                                options={[
                                    { value: 'txt', label: 'Text' },
                                    { value: 'json', label: 'JSON' },
                                ]}
                            />
                            <DownloadAction
                                file={`${words ? 'passphrase-words' : 'common-passwords'}.${exportFormat}`}
                                disabled={!count}
                                build={exportData}
                                mime={
                                    exportFormat === 'json'
                                        ? 'application/json'
                                        : 'text/plain;charset=utf-8'
                                }
                            />
                        </>
                    }
                >
                    <label className={cn(BOX, 'items-center sm:max-w-md')}>
                        <HugeiconsIcon
                            icon={Search01Icon}
                            size={16}
                            className="shrink-0 text-slate-400"
                        />
                        <input
                            type="search"
                            aria-label={words ? 'Search words' : 'Search passwords'}
                            placeholder={
                                words
                                    ? `Search ${wordList.length.toLocaleString('en-US')} words`
                                    : `Search ${passwords.length.toLocaleString('en-US')} common passwords`
                            }
                            className={cn(FIELD, 'h-9')}
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                        />
                    </label>
                    <BarSelect
                        label="Length"
                        value={length}
                        onChange={setLength}
                        options={[
                            { value: 'all', label: 'All lengths' },
                            ...lengths.map(([, value]) => ({
                                value,
                                label: `${value} · ${(matches.counts[value] ?? 0).toLocaleString('en-US')}`,
                            })),
                        ]}
                    />
                    {words && (
                        <BarSelect
                            label="Starts with"
                            value={letter}
                            options={letterChoices}
                            onChange={setLetter}
                        />
                    )}
                </Bar>
                {/* A new search or filter starts at the top and settles in */}
                <div
                    key={`${query}|${length}|${letter}`}
                    role="region"
                    aria-label={words ? 'Matching words' : 'Matching passwords'}
                    className="ws-scroll sec-swap min-h-0 flex-1 overflow-y-auto"
                >
                    {count ? (
                        <TileGrid
                            data={data}
                            indexes={matches.indexes}
                            ranked={!words}
                            describe={describe}
                        />
                    ) : (
                        <Empty
                            task={words ? 'passphrase-samples' : 'password-samples'}
                            title={words ? 'No words match' : 'No passwords match'}
                        >
                            Try a shorter search or another length
                            {words ? ' or starting letter' : ''}.
                        </Empty>
                    )}
                </div>
            </Card>
            <DialogContent className="w-[min(92vw,56rem)]">
                <DialogHeader icon={<HugeiconsIcon icon={DatabaseIcon} size={20} />}>
                    <DialogTitle>Dataset overview</DialogTitle>
                    <DialogDescription>
                        {words ? 'Passphrase word list' : 'Common passwords'}
                    </DialogDescription>
                </DialogHeader>
                <div className="mt-4 grid gap-4">
                    <div className="grid gap-3 sm:grid-cols-2">
                        <StatCard
                            label={words ? 'Words' : 'Passwords'}
                            value={stats.total.toLocaleString('en-US')}
                            icon={DatabaseIcon}
                        />
                        <StatCard
                            label={words ? 'Length categories' : 'Unique passwords'}
                            value={(words
                                ? wordStats.uniqueCategories
                                : passwordStats.unique
                            ).toLocaleString('en-US')}
                            icon={DatabaseIcon}
                        />
                    </div>
                    <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                        <Distribution title="Length distribution" data={stats.lengthDistribution} />
                        <Distribution
                            title={words ? 'Length categories' : 'Character categories'}
                            data={
                                words
                                    ? wordStats.categoryDistribution
                                    : passwordStats.charsetDistribution
                            }
                        />
                        {words && (
                            <Distribution
                                title="Starting letters"
                                data={wordStats.startingLetterDistribution}
                            />
                        )}
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}

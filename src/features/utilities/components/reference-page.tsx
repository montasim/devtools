import { Search01Icon } from '@hugeicons/core-free-icons';
import { useDeferredValue, useEffect, useMemo, useState, type ReactNode } from 'react';

import { NoMatches } from '@/features/json/components/result/states';
import { Bar, BarSelect, Card } from '@/features/security/components/security-ui';
import { ResultActions } from '@/features/security/components/security-results';
import type { Operation, ReportCard } from '@/features/security/components/security-workspace';

import { TextBox } from './kit';

export interface RefGroup {
    value: string;
    label: string;
    /** What the group means, next to its name ("The request has a problem"). */
    note?: string;
}

/** A sticky band naming a group: name, how many, what it means. */
export function GroupBand({ title, count, note }: { title: string; count: string; note?: string }) {
    return (
        <div className="sticky top-0 z-10 flex h-10 items-center gap-3 border-y border-slate-200 bg-slate-50/95 px-4 backdrop-blur dark:border-white/10 dark:bg-zinc-800/95">
            <h3 className="shrink-0 text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-200">
                {title}
            </h3>
            <span className="shrink-0 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                {count}
            </span>
            {note && (
                <span className="hidden truncate text-xs text-slate-400 sm:inline dark:text-slate-500">
                    · {note}
                </span>
            )}
        </div>
    );
}

/** A MIME-style type with its top level dimmed: application/<b>json</b>. */
export function TypeName({ type }: { type: string }) {
    const slash = type.indexOf('/');
    return (
        <span className="truncate font-mono text-sm">
            <span className="text-slate-400 dark:text-slate-500">{type.slice(0, slash + 1)}</span>
            <span className="font-medium text-slate-900 dark:text-white">
                {type.slice(slash + 1)}
            </span>
        </span>
    );
}

/** File extensions as small chips. */
export function Extensions({ list }: { list: string[] }) {
    return (
        <span className="flex flex-wrap gap-1">
            {list.map((e) => (
                <span
                    key={e}
                    className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-600 dark:bg-white/10 dark:text-slate-300"
                >
                    {e}
                </span>
            ))}
        </span>
    );
}

/**
 * A grouped reference (HTTP status codes, MIME types, content types): search and a group in the
 * bar, then each group under a sticky band, laid out by the page (`children`). Save, Share and
 * Download take what is listed.
 */
export function GroupedReference<T>({
    label,
    noun,
    items,
    groups,
    groupOf,
    matches,
    placeholder,
    operation,
    filename,
    card,
    initialSearch,
    children,
}: {
    label: string;
    /** Plural, lowercase: "status codes". */
    noun: string;
    items: readonly T[];
    groups: RefGroup[];
    groupOf: (item: T) => string;
    /** Whether an item matches the search (lowercased, and as typed). */
    matches: (item: T, query: string, raw: string) => boolean;
    placeholder: string;
    operation: Operation;
    filename: string;
    /** The item in a save, share or download. */
    card: (item: T) => Omit<ReportCard, 'group'>;
    /** A search handed in (the AI Workspace's Open in tool). */
    initialSearch?: string;
    children: (items: T[], group: RefGroup) => ReactNode;
}) {
    const [search, setSearch] = useState(initialSearch ?? '');
    const raw = useDeferredValue(search.trim());
    const query = raw.toLowerCase();
    const [group, setGroup] = useState('all');

    const found = useMemo(
        () => (query ? items.filter((it) => matches(it, query, raw)) : [...items]),
        [items, matches, query, raw],
    );
    const sections = useMemo(
        () =>
            groups
                .filter((g) => group === 'all' || g.value === group)
                .map((g) => ({ group: g, items: found.filter((it) => groupOf(it) === g.value) }))
                .filter((s) => s.items.length),
        [found, group, groupOf, groups],
    );
    const count = sections.reduce((n, s) => n + s.items.length, 0);
    const counts = useMemo(() => {
        const c: Record<string, number> = {};
        for (const it of found) c[groupOf(it)] = (c[groupOf(it)] ?? 0) + 1;
        return c;
    }, [found, groupOf]);

    const { publish } = operation;
    useEffect(() => {
        const cards = sections.flatMap((s) =>
            s.items.map((it) => ({ ...card(it), group: s.group.label })),
        );
        publish(
            cards.length
                ? {
                      cards,
                      text: sections
                          .map(
                              (s) =>
                                  `${s.group.label}\n` +
                                  s.items
                                      .map((it) => {
                                          const c = card(it);
                                          return `  ${c.label}${c.text ? ` — ${c.text}` : ''}`;
                                      })
                                      .join('\n'),
                          )
                          .join('\n\n'),
                  }
                : undefined,
        );
    }, [card, publish, sections]);

    return (
        <Card label={label}>
            <Bar
                className="gap-x-3"
                actions={
                    <>
                        <span
                            className="mr-1 text-xs whitespace-nowrap text-slate-500 tabular-nums"
                            aria-live="polite"
                        >
                            {count.toLocaleString('en-US')} {noun}
                        </span>
                        {count > 0 && <ResultActions operation={operation} filename={filename} />}
                    </>
                }
            >
                <TextBox
                    label={`Search ${noun}`}
                    icon={Search01Icon}
                    value={search}
                    onChange={setSearch}
                    placeholder={placeholder}
                    type="search"
                    className="sm:max-w-md"
                />
                <BarSelect
                    label="Category"
                    value={group}
                    onChange={setGroup}
                    options={[
                        { value: 'all', label: `All · ${found.length}` },
                        ...groups.map((g) => ({
                            value: g.value,
                            label: `${g.label} · ${counts[g.value] ?? 0}`,
                        })),
                    ]}
                />
            </Bar>
            <div
                key={`${query}|${group}`}
                className="ws-scroll sec-swap min-h-0 flex-1 overflow-y-auto"
            >
                {sections.length ? (
                    sections.map((s) => (
                        <section key={s.group.value} aria-label={s.group.label}>
                            <GroupBand
                                title={s.group.label}
                                count={String(s.items.length)}
                                note={s.group.note}
                            />
                            {children(s.items, s.group)}
                        </section>
                    ))
                ) : (
                    <NoMatches title={`No ${noun} match`}>
                        Try a shorter search
                        {group !== 'all' ? ', or set Category back to All' : ''}.
                    </NoMatches>
                )}
            </div>
        </Card>
    );
}

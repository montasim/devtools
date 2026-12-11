import { useDeferredValue, useEffect, useMemo, useState } from 'react';

import { CopyChip } from '@/features/json/components/result/cards-view';
import { ResultActions } from '@/features/security/components/security-results';
import { Empty, Motion, Panel, SPLIT, TextPane } from '@/features/security/components/security-ui';
import type { Operation } from '@/features/security/components/security-workspace';
import { usePreference } from '@/features/utilities/preferences';
import { Chips } from '@/features/utilities/components/kit';
import { GroupBand } from '@/features/utilities/components/reference-page';
import { cn } from '@/lib/utils';

import { auditResponse, type HeaderGroup, KNOWN_COUNT, parseHeaders } from '../headers';
import { statusTone } from './response-view';
import { Scorecard } from './scorecard';
import { useHandedInput } from '@/features/library/paste-input';

const ORDER: HeaderGroup[] = [
    'General',
    'Request',
    'Response',
    'Content',
    'Caching',
    'CORS',
    'Security',
    'Cookies',
    'Other',
];

/** Paste raw headers (a request or a response): each explained; responses get a security scorecard. */
export default function HeadersPage({ operation }: { operation: Operation }) {
    const [text, setText] = usePreference('headers.text', '');
    useHandedInput(operation.initialInput, text, setText);
    const [group, setGroup] = useState<'all' | HeaderGroup>('all');
    const input = useDeferredValue(text);
    const parsed = useMemo(() => (input.trim() ? parseHeaders(input) : null), [input]);
    const findings = useMemo(
        () => (parsed?.kind === 'response' ? auditResponse(parsed.headers) : []),
        [parsed],
    );
    const groups = useMemo(
        () =>
            ORDER.map((g) => ({
                g,
                n: parsed?.headers.filter((h) => h.group === g).length ?? 0,
            })).filter((x) => x.n),
        [parsed],
    );
    const shownGroup = groups.some((x) => x.g === group) ? group : 'all';
    const shown = (parsed?.headers ?? [])
        .filter((h) => shownGroup === 'all' || h.group === shownGroup)
        .sort((a, b) => ORDER.indexOf(a.group) - ORDER.indexOf(b.group));

    const { publish } = operation;
    useEffect(() => {
        publish(
            parsed?.headers.length
                ? {
                      cards: [
                          ...parsed.headers.map((h) => ({
                              label: h.name,
                              text: h.value,
                              ...(h.about && { detail: h.about }),
                          })),
                          ...findings
                              .filter((f) => f.level !== 'good')
                              .map((f) => ({ label: f.title, text: f.detail, group: 'Check' })),
                      ],
                      text: parsed.headers.map((h) => `${h.name}: ${h.value}`).join('\n'),
                  }
                : undefined,
        );
    }, [findings, parsed, publish]);

    return (
        <div data-enter-group className={SPLIT}>
            <TextPane
                title="Raw headers"
                text={text}
                setText={setText}
                placeholder={
                    'Paste a request or a response, e.g.\nGET /api HTTP/1.1\nHost: example.com\nAccept: application/json'
                }
            />
            <Panel
                fill
                flush
                title="Headers"
                actions={
                    parsed?.headers.length ? (
                        <ResultActions operation={operation} filename="headers.txt" />
                    ) : undefined
                }
            >
                <Motion
                    motionKey={parsed?.headers.length ? 'ok' : input.trim() ? 'none' : 'empty'}
                    className="flex min-h-0 flex-1 flex-col overflow-y-auto"
                >
                    {!input.trim() ? (
                        <Empty
                            task="headers-parse"
                            title="Each header, explained, will appear here"
                        >
                            Paste raw headers from your browser’s network panel, curl -i or a log.
                            Each is explained from {KNOWN_COUNT} known headers, and a response also
                            gets a security check.
                        </Empty>
                    ) : !parsed?.headers.length ? (
                        <p className="p-4 text-sm text-slate-500 dark:text-slate-400">
                            No headers found. Each line should look like <code>Name: value</code>.
                        </p>
                    ) : (
                        <>
                            <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 px-4 py-2.5 text-sm dark:border-white/10">
                                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium capitalize text-slate-600 dark:bg-white/10 dark:text-slate-300">
                                    {parsed.kind}
                                </span>
                                {parsed.method && (
                                    <span className="font-mono font-semibold">{parsed.method}</span>
                                )}
                                {parsed.path && (
                                    <span className="truncate font-mono text-slate-600 dark:text-slate-300">
                                        {parsed.path}
                                    </span>
                                )}
                                {parsed.status !== undefined && (
                                    <span
                                        className={cn(
                                            'rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset',
                                            statusTone(parsed.status),
                                        )}
                                    >
                                        {parsed.status} {parsed.reason}
                                    </span>
                                )}
                                {parsed.version && (
                                    <span className="text-xs text-slate-500">{parsed.version}</span>
                                )}
                            </div>
                            {findings.length > 0 && <Scorecard findings={findings} />}
                            <section aria-label="Headers">
                                <GroupBand title="Headers" count={String(parsed.headers.length)} />
                                {groups.length > 1 && (
                                    <div className="border-b border-slate-100 px-4 py-2 dark:border-white/5">
                                        <Chips
                                            label="Header group"
                                            value={shownGroup}
                                            onChange={setGroup}
                                            items={[
                                                {
                                                    value: 'all' as const,
                                                    label: `All · ${parsed.headers.length}`,
                                                },
                                                ...groups.map(({ g, n }) => ({
                                                    value: g,
                                                    label: `${g} · ${n}`,
                                                })),
                                            ]}
                                        />
                                    </div>
                                )}
                                <ul
                                    key={shownGroup}
                                    className="sec-cascade divide-y divide-slate-100 dark:divide-white/5"
                                >
                                    {shown.map((h) => (
                                        <li
                                            key={`${h.name}${h.line}`}
                                            className="sec-row group relative grid grid-cols-[minmax(0,10rem)_minmax(0,1fr)] gap-x-4 px-4 py-2 hover:bg-slate-50 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)] dark:hover:bg-white/5"
                                        >
                                            <span
                                                className="truncate font-mono text-xs font-medium text-slate-900 dark:text-white"
                                                title={h.name}
                                            >
                                                {h.name}
                                            </span>
                                            <span className="min-w-0 pr-8">
                                                <span className="block font-mono text-xs break-all text-slate-700 dark:text-slate-200">
                                                    {h.value}
                                                </span>
                                                {h.about && (
                                                    <span className="mt-0.5 block text-[11px] text-slate-500 dark:text-slate-400">
                                                        {h.about}
                                                    </span>
                                                )}
                                            </span>
                                            <span className="absolute top-1.5 right-3 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100 [@media(hover:none)]:hidden">
                                                <CopyChip
                                                    text={`${h.name}: ${h.value}`}
                                                    what={h.name}
                                                    iconOnly
                                                />
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            </section>
                            {parsed.skipped.length > 0 && (
                                <p className="px-4 py-3 text-xs text-slate-500">
                                    Not read as headers: line
                                    {parsed.skipped.length === 1 ? '' : 's'}{' '}
                                    {parsed.skipped.join(', ')}.
                                </p>
                            )}
                        </>
                    )}
                </Motion>
            </Panel>
        </div>
    );
}

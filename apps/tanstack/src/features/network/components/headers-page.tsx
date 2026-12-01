import {
    AlertCircleIcon,
    CancelCircleIcon,
    CheckmarkCircle02Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useDeferredValue, useEffect, useMemo, useState } from 'react';

import { CopyChip } from '@/features/json/components/result/cards-view';
import { ResultActions } from '@/features/security/components/security-results';
import { Empty, Motion, Panel, SPLIT, TextPane } from '@/features/security/components/security-ui';
import type { Operation } from '@/features/security/components/security-workspace';
import { usePreference } from '@/features/utilities/preferences';
import { Chips } from '@/features/utilities/components/kit';
import { GroupBand } from '@/features/utilities/components/reference-page';
import { cn } from '@/lib/utils';

import { auditResponse, type Finding, type HeaderGroup, parseHeaders } from '../headers';
import { statusTone } from './response-view';

const SAMPLE = `HTTP/2 200 OK
date: Tue, 01 Dec 2026 16:20:00 GMT
content-type: text/html; charset=utf-8
cache-control: public, max-age=600
etag: "33a64df551425fcc55e4d42a148795d9f25f89d4"
server: nginx
x-powered-by: Express
access-control-allow-origin: *
strict-transport-security: max-age=63072000; includeSubDomains
x-content-type-options: nosniff
set-cookie: session=abc123; Path=/; HttpOnly
vary: Accept-Encoding
x-request-id: 8f14e45f-ceea-467a`;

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
const MARK = {
    good: { icon: CheckmarkCircle02Icon, tone: 'text-brand-600 dark:text-brand-400' },
    warn: { icon: AlertCircleIcon, tone: 'text-amber-600 dark:text-amber-400' },
    bad: { icon: CancelCircleIcon, tone: 'text-rose-600 dark:text-rose-400' },
};
const GRADE_TONE: Record<string, string> = {
    A: 'bg-brand-600 text-white',
    B: 'bg-brand-500 text-white',
    C: 'bg-amber-500 text-white',
    D: 'bg-orange-500 text-white',
    F: 'bg-rose-600 text-white',
};

/** A–F from the share of checks that pass; a hard failure caps it at D. */
function grade(findings: Finding[]) {
    const pass = findings.filter((f) => f.level === 'good').length / findings.length;
    const letter =
        pass === 1 ? 'A' : pass >= 0.8 ? 'B' : pass >= 0.6 ? 'C' : pass >= 0.4 ? 'D' : 'F';
    return findings.some((f) => f.level === 'bad') && letter < 'D' ? 'D' : letter;
}

/** Response headers scored: a grade, a tile per check, and the lines that fix the rest. */
function Scorecard({ findings }: { findings: Finding[] }) {
    const passed = findings.filter((f) => f.level === 'good').length;
    const letter = grade(findings);
    const fixes = findings.map((f) => f.fix).filter((f): f is string => !!f);
    const snippet = fixes.join('\n\n');
    return (
        <section
            aria-label="Security check"
            className="border-b border-slate-200 dark:border-white/10"
        >
            <div className="flex items-center gap-3 px-4 pt-3 pb-2.5">
                <span
                    className={cn(
                        'grid size-9 shrink-0 place-items-center rounded-lg text-lg font-bold',
                        GRADE_TONE[letter],
                    )}
                    aria-label={`Grade ${letter}`}
                >
                    {letter}
                </span>
                <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        {passed} of {findings.length} security checks pass
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                        {fixes.length
                            ? `${fixes.length} to fix: the lines below do it.`
                            : 'Nothing to fix.'}{' '}
                        Hover a check for why it matters.
                    </p>
                </div>
            </div>
            <ul className="sec-cascade grid grid-cols-2 gap-1.5 px-4 pb-3 sm:grid-cols-3">
                {findings.map((f) => (
                    <li
                        key={f.title}
                        title={`${f.title}: ${f.detail}`}
                        className="sec-row flex min-w-0 items-start gap-2 rounded-lg border border-slate-200 px-2.5 py-2 dark:border-white/10"
                    >
                        <HugeiconsIcon
                            icon={MARK[f.level].icon}
                            size={15}
                            className={cn('mt-px shrink-0', MARK[f.level].tone)}
                        />
                        <span className="min-w-0">
                            <span className="block truncate text-xs font-medium text-slate-900 dark:text-white">
                                {f.tile ?? f.title}
                            </span>
                            <span
                                className={cn(
                                    'block truncate font-mono text-[11px]',
                                    f.level === 'good'
                                        ? 'text-slate-500 dark:text-slate-400'
                                        : MARK[f.level].tone,
                                )}
                            >
                                {f.status ?? f.detail}
                            </span>
                        </span>
                    </li>
                ))}
            </ul>
            {fixes.length > 0 && (
                <div className="mx-4 mb-3 overflow-hidden rounded-lg border border-slate-200 dark:border-white/10">
                    <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-50 py-1 pr-1 pl-3 dark:border-white/10 dark:bg-zinc-800/60">
                        <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                            Add these headers
                        </span>
                        <span className="ml-auto">
                            <CopyChip text={snippet} what="the fixes" iconOnly />
                        </span>
                    </div>
                    <pre className="overflow-x-auto px-3 py-2.5 font-mono text-xs leading-relaxed">
                        {snippet.split('\n').map((line, i) => (
                            <span
                                key={i}
                                className={cn(
                                    'block',
                                    line.startsWith('#')
                                        ? 'text-slate-400 dark:text-slate-500'
                                        : 'text-slate-900 dark:text-white',
                                )}
                            >
                                {line || ' '}
                            </span>
                        ))}
                    </pre>
                </div>
            )}
        </section>
    );
}

/** Paste raw headers (a request or a response): each explained; responses get a security scorecard. */
export default function HeadersPage({ operation }: { operation: Operation }) {
    const [text, setText] = usePreference('headers.text', '');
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
                sample={() => setText(SAMPLE)}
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
                            onSample={() => setText(SAMPLE)}
                        >
                            Paste raw headers from your browser’s network panel, curl -i or a log. A
                            response also gets a security check.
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

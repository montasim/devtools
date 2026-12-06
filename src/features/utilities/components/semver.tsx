import {
    AlertCircleIcon,
    CheckmarkCircle02Icon,
    CancelCircleIcon,
    FilterIcon,
    Tag01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useDeferredValue, useEffect, useMemo } from 'react';

import type { TaskId } from '@/features/json/tasks/registry';
import { ResultActions, ToolError } from '@/features/security/components/security-results';
import {
    Bar,
    BarSelect,
    Card,
    Empty,
    Motion,
    Panel,
    SPLIT,
    TextPane,
} from '@/features/security/components/security-ui';
import type { Operation } from '@/features/security/components/security-workspace';
import { cn } from '@/lib/utils';

import { usePreference } from '../preferences';
import { check, rangeOf, sortVersions } from '../semver';
import { rowsReport, TextBox, ValueRows, type ValueRow } from './kit';

type Props = { operation: Operation; task: TaskId };

export default function SemverPage(props: Props) {
    return props.task === 'semver-sort' ? <SortVersions {...props} /> : <CheckVersion {...props} />;
}

/** One version: taken apart, its next versions, and whether a range takes it. */
function CheckVersion({ operation }: Props) {
    const [version, setVersion] = usePreference('semver.version', '');
    const [rangeText, setRangeText] = usePreference('semver.range', '');
    const rangeError = useMemo(() => {
        if (!rangeText.trim()) return undefined;
        const r = rangeOf(rangeText);
        return 'error' in r ? r.error : undefined;
    }, [rangeText]);

    const outcome = useMemo(() => {
        if (!version.trim()) return null;
        try {
            return check(version, rangeError ? '' : rangeText);
        } catch (e) {
            return { error: (e as Error).message };
        }
    }, [rangeError, rangeText, version]);

    const rows = useMemo<ValueRow[]>(() => {
        if (!outcome || 'error' in outcome) return [];
        const c = outcome;
        return [
            ...(c.range !== null
                ? [
                      {
                          label: 'In the range',
                          value: c.satisfies
                              ? `Yes: ${c.version} is in ${c.range}`
                              : `No: ${c.version} is outside ${c.range}`,
                          plain: true,
                          current: true,
                      },
                      { label: 'The range means', value: c.rangeMeans!, detail: 'As npm reads it' },
                  ]
                : []),
            { label: 'Version', value: c.version, current: c.range === null },
            { label: 'Major', value: String(c.major) },
            { label: 'Minor', value: String(c.minor) },
            { label: 'Patch', value: String(c.patch) },
            ...(c.prerelease ? [{ label: 'Pre-release', value: c.prerelease }] : []),
            ...(c.build
                ? [{ label: 'Build', value: c.build, detail: 'Ignored when comparing' }]
                : []),
            { label: 'Next patch', value: c.next.patch },
            { label: 'Next minor', value: c.next.minor },
            { label: 'Next major', value: c.next.major },
            { label: 'Next pre-release', value: c.next.prerelease },
        ];
    }, [outcome]);

    const { publish } = operation;
    useEffect(() => {
        publish(rows.length ? rowsReport(rows, `Semver ${version.trim()}`) : undefined);
    }, [publish, rows, version]);

    const verdict = outcome && !('error' in outcome) ? outcome.satisfies : null;
    return (
        <Card label="Check a version">
            <Bar
                className="gap-x-4 gap-y-2"
                actions={
                    rows.length > 0 && <ResultActions operation={operation} filename="semver.txt" />
                }
            >
                <TextBox
                    label="Version"
                    icon={Tag01Icon}
                    value={version}
                    onChange={setVersion}
                    placeholder="Version: 1.4.2"
                    mono
                    className="sm:max-w-xs"
                />
                <TextBox
                    label="Range"
                    icon={FilterIcon}
                    value={rangeText}
                    onChange={setRangeText}
                    placeholder="Range (optional): ^1.2.0, ~1.4, >=2 <3"
                    mono
                    invalid={rangeError}
                    className="sm:max-w-sm"
                />
            </Bar>
            <Motion
                motionKey={outcome ? ('error' in outcome ? 'error' : `ok${verdict}`) : 'empty'}
                className="ws-scroll min-h-0 flex-1 overflow-y-auto"
            >
                {!outcome ? (
                    <Empty task="semver-check" title="The version will appear here">
                        Type a version, and a range to see whether it is in it.
                    </Empty>
                ) : 'error' in outcome ? (
                    <div className="p-4">
                        <ToolError message={outcome.error} />
                    </div>
                ) : (
                    <ValueRows rows={rows} />
                )}
            </Motion>
        </Card>
    );
}

const ORDERS = [
    { value: 'desc', label: 'Newest first' },
    { value: 'asc', label: 'Oldest first' },
] as const;

/** A list of versions in semver order, and the highest a range takes. */
function SortVersions({ operation }: Props) {
    const [text, setText] = usePreference('semver.list', '');
    const [order, setOrder] = usePreference<'asc' | 'desc'>('semver.order', 'desc');
    const [rangeText, setRangeText] = usePreference('semver.listRange', '');
    const deferred = useDeferredValue(text);
    const rangeError = useMemo(() => {
        if (!rangeText.trim()) return undefined;
        const r = rangeOf(rangeText);
        return 'error' in r ? r.error : undefined;
    }, [rangeText]);

    const outcome = useMemo(() => {
        if (!deferred.trim()) return null;
        try {
            return sortVersions(deferred, { order, range: rangeError ? '' : rangeText });
        } catch (e) {
            return { error: (e as Error).message };
        }
    }, [deferred, order, rangeError, rangeText]);
    const ok = outcome && !('error' in outcome) ? outcome : null;

    const { publish } = operation;
    useEffect(() => {
        if (!ok || !ok.sorted.length) return publish(undefined);
        const matching = new Set(ok.matching ?? []);
        publish({
            cards: [
                ...(ok.matching
                    ? [
                          {
                              label: `Highest in ${rangeText.trim()}`,
                              text: ok.highest ?? 'None',
                          },
                      ]
                    : []),
                { label: 'Sorted', text: ok.sorted.join('\n') },
                ...(ok.invalid.length
                    ? [{ label: 'Not versions', text: ok.invalid.join('\n') }]
                    : []),
            ],
            text: ok.sorted
                .map((v) => (ok.matching && matching.has(v) ? `${v}  (in range)` : v))
                .join('\n'),
        });
    }, [ok, publish, rangeText]);

    const matching = new Set(ok?.matching ?? []);
    return (
        <div data-enter-group className={SPLIT}>
            <TextPane
                title="Versions"
                text={text}
                setText={setText}
                placeholder={
                    'One per line, or separated by commas, e.g.\n1.10.0\n1.2.0\n2.0.0-beta.1'
                }
                onFileDrop={(file) => void file.text().then(setText)}
            />
            <Panel
                fill
                title="Sorted"
                actions={
                    <>
                        <BarSelect
                            label="Order"
                            hideLabel
                            value={order}
                            onChange={setOrder}
                            options={ORDERS}
                        />
                        {ok && ok.sorted.length > 0 && (
                            <ResultActions operation={operation} filename="versions.txt" />
                        )}
                    </>
                }
                settings={
                    <>
                        <TextBox
                            className="min-w-36 basis-auto sm:max-w-none"
                            label="Range"
                            icon={FilterIcon}
                            value={rangeText}
                            onChange={setRangeText}
                            placeholder="Range (optional): ^1.2.0 marks the versions in it"
                            mono
                            invalid={rangeError}
                        />
                    </>
                }
            >
                <Motion
                    motionKey={outcome ? ('error' in outcome ? 'error' : 'ok') : 'empty'}
                    className="ws-scroll min-h-0 flex-1 overflow-y-auto"
                >
                    {!outcome ? (
                        <Empty task="semver-sort" title="The sorted versions will appear here">
                            Paste versions on the left, one per line, or drop a .txt file.
                        </Empty>
                    ) : 'error' in outcome ? (
                        <div className="p-4">
                            <ToolError message={outcome.error} />
                        </div>
                    ) : (
                        <>
                            {ok!.matching && (
                                <p className="flex items-center gap-2 border-b border-slate-200 px-4 py-3 text-sm font-semibold text-slate-900 dark:border-white/10 dark:text-white">
                                    {ok!.highest ? (
                                        <>
                                            <HugeiconsIcon
                                                icon={CheckmarkCircle02Icon}
                                                size={18}
                                                className="text-brand-600"
                                            />
                                            Highest in {rangeText.trim()}:{' '}
                                            <span className="font-mono">{ok!.highest}</span>
                                            <span className="font-normal text-slate-500 dark:text-slate-400">
                                                · {ok!.matching.length} of {ok!.sorted.length} match
                                            </span>
                                        </>
                                    ) : (
                                        <>
                                            <HugeiconsIcon
                                                icon={CancelCircleIcon}
                                                size={18}
                                                className="text-rose-500"
                                            />
                                            None of the {ok!.sorted.length} versions is in{' '}
                                            {rangeText.trim()}
                                        </>
                                    )}
                                </p>
                            )}
                            <ul className="sec-cascade divide-y divide-slate-100 dark:divide-white/5">
                                {ok!.sorted.map((v, i) => (
                                    <li
                                        key={`${i}:${v}`}
                                        className={cn(
                                            'sec-row flex items-center gap-3 px-4 py-2.5',
                                            ok!.matching && !matching.has(v) && 'opacity-50',
                                        )}
                                    >
                                        <span className="w-8 shrink-0 text-right text-xs text-slate-400 tabular-nums">
                                            {i + 1}
                                        </span>
                                        <span className="truncate font-mono text-sm">{v}</span>
                                        {v === ok!.highest && (
                                            <span className="ml-auto rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700 dark:bg-brand-500/10 dark:text-brand-300">
                                                Highest match
                                            </span>
                                        )}
                                    </li>
                                ))}
                                {ok!.invalid.map((v, i) => (
                                    <li
                                        key={`bad${i}:${v}`}
                                        className="sec-row flex items-center gap-3 px-4 py-2.5"
                                    >
                                        <HugeiconsIcon
                                            icon={AlertCircleIcon}
                                            size={14}
                                            className="ml-4 shrink-0 text-rose-500"
                                        />
                                        <span className="truncate font-mono text-sm text-slate-500">
                                            {v}
                                        </span>
                                        <span className="ml-auto text-xs text-slate-500 dark:text-slate-400">
                                            Not a version
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        </>
                    )}
                </Motion>
            </Panel>
        </div>
    );
}

import {
    AlertCircleIcon,
    CheckmarkCircle02Icon,
    Copy01Icon,
    Mail01Icon,
    MailBlock01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { useDeferredValue, useEffect, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { useHandedInput } from '@/features/library/paste-input';
import { ResultActions } from '@/features/security/components/security-results';
import { Empty, Motion, Panel, SPLIT, TextPane } from '@/features/security/components/security-ui';
import type { Operation } from '@/features/security/components/security-workspace';
import { useCopy } from '@/hooks/use-copy';
import { cn } from '@/lib/utils';

import {
    type EmailCheck,
    type EmailList,
    checkEntry,
    LIST_SIZE,
    loadList,
    readEntries,
} from '../email-lists';
import { usePreference } from '../preferences';
import { GroupBand } from './reference-page';

type Status = EmailCheck['status'];

interface ListCopy {
    /** Each group's name, for the legend and its band. */
    names: Record<Status, string>;
    /** "3 of 6 are disposable" */
    headline: (n: number, total: number) => string;
    /** The group worth keeping, for "Copy the N … addresses". */
    keep: Status;
    keepLabel: string;
    title: string;
    /** What the list holds, after its size: "4,730 free email providers". */
    what: string;
    /** The answer when only one entry was checked. */
    verdict: Record<Status, (r: EmailCheck) => string>;
    sample: string;
    icon: IconSvgElement;
}

const COPY: Record<EmailList, ListCopy> = {
    temp: {
        names: { listed: 'Disposable', clear: 'Real inbox', invalid: 'Not an address' },
        headline: (n, total) =>
            n
                ? `${n} of ${total} ${n === 1 ? 'is' : 'are'} disposable`
                : `None of the ${total} are disposable`,
        keep: 'clear',
        keepLabel: 'real addresses',
        title: 'Disposable or not, for each address',
        what: 'known disposable email domains',
        verdict: {
            listed: (r) => `${r.domain} is a disposable email domain`,
            clear: (r) => `${r.domain} is not a known disposable domain`,
            invalid: () => 'This is not an email address or domain',
        },
        icon: MailBlock01Icon,
        sample: [
            'ada@mailinator.com',
            'billing@stripe.com',
            'temp@10minutemail.com',
            'x7@inbox.guerrillamail.com',
            'jane.doe@gmail.com',
            'not-an-address',
        ].join('\n'),
    },
    free: {
        names: { listed: 'Free provider', clear: 'Company or other', invalid: 'Not an address' },
        headline: (n, total) =>
            n
                ? `${n} of ${total} ${n === 1 ? 'is' : 'are'} on a free provider`
                : `None of the ${total} use a free provider`,
        keep: 'clear',
        keepLabel: 'company addresses',
        title: 'Free provider or not, for each address',
        what: 'free email providers',
        verdict: {
            listed: (r) => `${r.domain} is a free email provider`,
            clear: (r) => `${r.domain} is not a free email provider`,
            invalid: () => 'This is not an email address or domain',
        },
        icon: Mail01Icon,
        sample: [
            'ada@gmail.com',
            'team@acme.io',
            'bob@outlook.com',
            'jane@yahoo.co.uk',
            'ceo@stripe.com',
            'hello@proton.me',
        ].join('\n'),
    },
};

/** Group order, and each group's colour (bar, dot and legend). */
const ORDER: Status[] = ['listed', 'clear', 'invalid'];
const TONE: Record<EmailList, Record<Status, string>> = {
    temp: {
        listed: 'bg-rose-500',
        clear: 'bg-brand-500',
        invalid: 'bg-slate-300 dark:bg-slate-600',
    },
    free: {
        listed: 'bg-sky-500',
        clear: 'bg-brand-500',
        invalid: 'bg-slate-300 dark:bg-slate-600',
    },
};

type Filter = 'all' | Status;

/** Copies one group's addresses, one per line: the list to keep. */
function CopyGroup({ items, label }: { items: EmailCheck[]; label: string }) {
    const { copy, copied } = useCopy();
    return (
        <Button
            variant="primary"
            size="icon-sm"
            aria-label={`Copy ${items.length} ${label}`}
            title={`Copy ${items.length} ${label}`}
            disabled={!items.length}
            onClick={() =>
                void copy(items.map((r) => r.input).join('\n'), `${items.length} ${label}`)
            }
        >
            <HugeiconsIcon icon={copied ? CheckmarkCircle02Icon : Copy01Icon} size={14} />
        </Button>
    );
}

/** name@domain with the domain dimmed: the part the check is about stays readable. */
function Address({ value }: { value: string }) {
    const at = value.lastIndexOf('@');
    if (at < 0) return <span className="truncate font-mono text-sm">{value}</span>;
    return (
        <span className="truncate font-mono text-sm">
            <span className="text-slate-900 dark:text-white">{value.slice(0, at)}</span>
            <span className="text-slate-400 dark:text-slate-500">{value.slice(at)}</span>
        </span>
    );
}

/** Paste addresses or domains (one per line); each is checked against the list in the browser. */
export default function EmailChecker({
    list,
    operation,
}: {
    list: EmailList;
    operation: Operation;
}) {
    const copy = COPY[list];
    const task = list === 'temp' ? 'temp-email-check' : 'free-email-check';
    const [text, setText] = usePreference(`email.${list}.text`, '');
    useHandedInput(operation.initialInput, text, setText);
    const [filter, setFilter] = useState<Filter>('all');
    const [domains, setDomains] = useState<Set<string> | null>(null);
    const [failed, setFailed] = useState(false);
    const deferred = useDeferredValue(text);
    useEffect(() => {
        let live = true;
        loadList(list).then(
            (d) => live && setDomains(d),
            () => live && setFailed(true),
        );
        return () => {
            live = false;
        };
    }, [list]);

    const results = useMemo(
        () => (domains ? readEntries(deferred).map((e) => checkEntry(e, domains)) : []),
        [deferred, domains],
    );
    const groups = useMemo(
        () =>
            ORDER.map((status) => ({ status, items: results.filter((r) => r.status === status) })),
        [results],
    );
    const count = (s: Status) => groups.find((g) => g.status === s)!.items.length;

    const { publish } = operation;
    useEffect(() => {
        publish(
            results.length
                ? {
                      cards: results.map((r) => ({
                          label: r.input,
                          text: copy.names[r.status],
                          ...(r.match && r.match !== r.domain && { detail: `via ${r.match}` }),
                      })),
                      text: [
                          'address,domain,result',
                          ...results.map((r) => `${r.input},${r.domain},${copy.names[r.status]}`),
                      ].join('\n'),
                  }
                : undefined,
        );
    }, [copy, publish, results]);

    const listed = count('listed');
    // One entry: a plain answer; the bar and the legend only mean something for a list
    const single = results.length === 1 ? results[0] : undefined;
    const shown = groups.filter(
        (g) => g.items.length && (single || filter === 'all' || g.status === filter),
    );
    return (
        <div data-enter-group className={SPLIT}>
            <TextPane
                title="Addresses or domains"
                text={text}
                setText={setText}
                placeholder={'One per line, e.g.\nada@mailinator.com\ngmail.com'}
                onFileDrop={(file) => void file.text().then(setText)}
            />
            <Panel
                fill
                title="Results"
                actions={
                    results.length > 0 && (
                        <ResultActions operation={operation} filename={`${list}-email-check.csv`} />
                    )
                }
            >
                <Motion
                    motionKey={!domains ? 'loading' : results.length ? 'ok' : 'empty'}
                    className="flex min-h-0 flex-1 flex-col"
                >
                    {failed ? (
                        <div className="p-4 text-sm text-rose-600">
                            The domain list could not be loaded. Reload the page to try again.
                        </div>
                    ) : !domains ? (
                        <div aria-label="Loading the domain list" className="grid gap-3 p-4">
                            {[0, 1, 2, 3, 4].map((i) => (
                                <span key={i} className="sk h-10 rounded-lg" />
                            ))}
                        </div>
                    ) : !results.length ? (
                        <Empty task={task} title={copy.title}>
                            Paste addresses or domains on the left, one per line, or drop a .txt or
                            .csv file, to check them against{' '}
                            {LIST_SIZE[list].toLocaleString('en-US')} {copy.what}.
                        </Empty>
                    ) : (
                        <>
                            <div className="grid gap-3 p-4">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <p className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-white">
                                        <HugeiconsIcon
                                            icon={
                                                single?.status === 'invalid'
                                                    ? AlertCircleIcon
                                                    : listed
                                                      ? copy.icon
                                                      : CheckmarkCircle02Icon
                                            }
                                            size={18}
                                            className={listed ? 'text-slate-500' : 'text-brand-600'}
                                        />
                                        {single
                                            ? copy.verdict[single.status](single)
                                            : copy.headline(listed, results.length)}
                                    </p>
                                    <CopyGroup
                                        items={groups.find((g) => g.status === copy.keep)!.items}
                                        label={copy.keepLabel}
                                    />
                                </div>
                                {/* Each group's share of the list */}
                                {!single && (
                                    <div
                                        className="flex h-2.5 gap-0.5 overflow-hidden rounded-full"
                                        aria-hidden
                                    >
                                        {groups.map(
                                            (g) =>
                                                g.items.length > 0 && (
                                                    <span
                                                        key={g.status}
                                                        className={cn(
                                                            'h-full transition-[flex-grow] duration-500',
                                                            TONE[list][g.status],
                                                        )}
                                                        style={{ flexGrow: g.items.length }}
                                                    />
                                                ),
                                        )}
                                    </div>
                                )}
                                {/* The legend is the filter */}
                                {!single && (
                                    <div
                                        role="group"
                                        aria-label="Show"
                                        className="flex flex-wrap gap-1.5"
                                    >
                                        {(['all', ...ORDER] as Filter[]).map((f) => {
                                            const n = f === 'all' ? results.length : count(f);
                                            return (
                                                <button
                                                    key={f}
                                                    type="button"
                                                    aria-pressed={filter === f}
                                                    disabled={!n}
                                                    onClick={() => setFilter(f)}
                                                    className="inline-flex h-7 items-center gap-1.5 rounded-full border border-slate-200 px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-40 aria-pressed:border-brand-300 aria-pressed:bg-brand-50 aria-pressed:text-brand-700 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/5 dark:aria-pressed:border-brand-500/40 dark:aria-pressed:bg-brand-500/10 dark:aria-pressed:text-brand-300"
                                                >
                                                    {f !== 'all' && (
                                                        <span
                                                            className={cn(
                                                                'size-2 rounded-full',
                                                                TONE[list][f],
                                                            )}
                                                        />
                                                    )}
                                                    {f === 'all' ? 'All' : copy.names[f]}
                                                    <span className="tabular-nums opacity-70">
                                                        {n}
                                                    </span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                            {shown.map((g) => (
                                <section key={g.status} aria-label={copy.names[g.status]}>
                                    <GroupBand
                                        title={copy.names[g.status]}
                                        count={String(g.items.length)}
                                    />
                                    <ul className="sec-cascade divide-y divide-slate-100 dark:divide-white/5">
                                        {g.items.map((r) => (
                                            <li
                                                key={r.input}
                                                className="sec-row flex items-center gap-3 px-4 py-2.5 hover:bg-slate-50/70 dark:hover:bg-white/[0.02]"
                                            >
                                                <span
                                                    className={cn(
                                                        'size-2 shrink-0 rounded-full',
                                                        TONE[list][r.status],
                                                    )}
                                                />
                                                <Address value={r.input} />
                                                <span className="ml-auto shrink-0 text-xs text-slate-500 dark:text-slate-400">
                                                    {r.status === 'invalid' ? (
                                                        <span className="inline-flex items-center gap-1">
                                                            <HugeiconsIcon
                                                                icon={AlertCircleIcon}
                                                                size={12}
                                                            />
                                                            No domain to check
                                                        </span>
                                                    ) : r.match && r.match !== r.domain ? (
                                                        `via ${r.match}`
                                                    ) : r.input === r.domain ? (
                                                        'domain'
                                                    ) : null}
                                                </span>
                                            </li>
                                        ))}
                                    </ul>
                                </section>
                            ))}
                        </>
                    )}
                </Motion>
            </Panel>
        </div>
    );
}

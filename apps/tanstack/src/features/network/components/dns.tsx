import {
    AlertCircleIcon,
    CancelCircleIcon,
    CheckmarkCircle02Icon,
    GlobalSearchIcon,
    Search01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useServerFn } from '@tanstack/react-start';
import { type ReactNode, useEffect, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { CopyChip } from '@/features/json/components/result/cards-view';
import { ResultActions, ToolError } from '@/features/security/components/security-results';
import { Bar, BarSelect, Card, Empty, Motion } from '@/features/security/components/security-ui';
import type { Operation } from '@/features/security/components/security-workspace';
import { WorkSkeleton } from '@/features/security/components/skeletons';
import { usePreference } from '@/features/utilities/preferences';
import { Chips, TextBox } from '@/features/utilities/components/kit';
import { cn } from '@/lib/utils';

import { type DnsInsights, readDns } from '../dns-insights';
import { DNS_TYPES, type DnsType, lookupDns } from '../network.functions';

const COMMON: DnsType[] = ['A', 'AAAA', 'CNAME', 'MX', 'TXT', 'NS', 'SOA', 'CAA'];
const TYPE_OPTIONS = [
    { value: 'all', label: 'All common' },
    ...DNS_TYPES.map((t) => ({ value: t, label: t })),
] as const;
const ABOUT: Record<DnsType, string> = {
    A: 'IPv4 address',
    AAAA: 'IPv6 address',
    CNAME: 'Alias for another name',
    MX: 'Mail server',
    TXT: 'Text: SPF, verification, DKIM…',
    NS: 'Name server',
    SOA: 'Zone authority and timers',
    CAA: 'Who may issue certificates',
    SRV: 'Service: host and port',
    PTR: 'Name for an IP address',
};
const ttl = (s?: number) =>
    s === undefined
        ? ''
        : s >= 86400
          ? `${Math.round(s / 86400)} d`
          : s >= 3600
            ? `${Math.round(s / 3600)} h`
            : s >= 120
              ? `${Math.round(s / 60)} min`
              : `${s} s`;

type Result = Awaited<ReturnType<typeof lookupDns>>;
type Level = 'good' | 'warn' | 'bad';
const MARK = {
    good: { icon: CheckmarkCircle02Icon, tone: 'text-brand-600 dark:text-brand-400' },
    warn: { icon: AlertCircleIcon, tone: 'text-amber-600 dark:text-amber-400' },
    bad: { icon: CancelCircleIcon, tone: 'text-rose-600 dark:text-rose-400' },
};

function Fact({ label, level, children }: { label: string; level?: Level; children: ReactNode }) {
    return (
        <section className="sec-row border-b border-slate-100 px-4 py-3 dark:border-white/5">
            <h3 className="mb-1 flex items-center gap-1.5 text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                {label}
                {level && (
                    <HugeiconsIcon
                        icon={MARK[level].icon}
                        size={14}
                        className={cn('ml-auto', MARK[level].tone)}
                    />
                )}
            </h3>
            {children}
        </section>
    );
}

const Tag = ({ children }: { children: ReactNode }) => (
    <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-xs text-slate-700 dark:bg-white/10 dark:text-slate-200">
        {children}
    </span>
);
const Muted = ({ children }: { children: ReactNode }) => (
    <p className="mt-0.5 text-xs break-all text-slate-500 dark:text-slate-400">{children}</p>
);

/** The records read for a person: providers, mail policy, verifications, certificate rules. */
function Summary({ info }: { info: DnsInsights }) {
    const { spf } = info;
    return (
        <div className="sec-cascade">
            {(info.addresses.length > 0 || info.alias) && (
                <Fact label="Points to">
                    {info.alias && (
                        <p className="font-mono text-sm break-all">
                            <span className="font-sans text-xs text-slate-500">alias of </span>
                            {info.alias}
                        </p>
                    )}
                    {info.addresses.map((a) => (
                        <p key={a} className="font-mono text-sm break-all">
                            {a}
                        </p>
                    ))}
                </Fact>
            )}
            <Fact label="Mail" level={info.mail ? undefined : 'warn'}>
                {info.mail ? (
                    <>
                        <p className="text-sm font-medium">
                            {info.mail.provider || 'Its own or an unknown provider'}
                        </p>
                        <Muted>{info.mail.hosts.join(', ')}</Muted>
                    </>
                ) : (
                    <p className="text-sm">No MX records: this domain doesn’t receive mail.</p>
                )}
            </Fact>
            <Fact
                label="Sender policy (SPF)"
                level={!spf || info.spfCount > 1 ? 'bad' : spf.all?.strict ? 'good' : 'warn'}
            >
                {!spf ? (
                    <p className="text-sm">No SPF record: anyone can send mail as this domain.</p>
                ) : (
                    <>
                        <p className="text-sm">
                            {spf.all
                                ? spf.all.meaning
                                : 'No “all” rule: mail from anyone else is not judged'}
                            {spf.all && (
                                <span className="ml-1.5 font-mono text-xs text-slate-500">
                                    {spf.all.mark}
                                </span>
                            )}
                        </p>
                        {info.spfCount > 1 && (
                            <p className="mt-0.5 text-xs text-rose-700 dark:text-rose-300">
                                {info.spfCount} SPF records: receivers treat that as an error. Keep
                                one.
                            </p>
                        )}
                        {spf.includes.length > 0 && (
                            <div className="mt-1.5 flex flex-wrap gap-1.5">
                                {spf.includes.map((i) => (
                                    <Tag key={i}>{i}</Tag>
                                ))}
                            </div>
                        )}
                        {spf.direct.length > 0 && <Muted>Also: {spf.direct.join(' ')}</Muted>}
                    </>
                )}
            </Fact>
            {info.dnsHost && (
                <Fact label="DNS hosted by">
                    <p className="text-sm font-medium">
                        {info.dnsHost.provider || 'Its own or an unknown provider'}
                    </p>
                    <Muted>
                        {info.dnsHost.hosts.length} name server
                        {info.dnsHost.hosts.length === 1 ? '' : 's'}
                    </Muted>
                </Fact>
            )}
            {(info.verified.length > 0 || info.other > 0) && (
                <Fact label="Verified with">
                    {info.verified.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                            {info.verified.map((v) => (
                                <Tag key={v}>{v}</Tag>
                            ))}
                        </div>
                    )}
                    {info.other > 0 && (
                        <Muted>
                            {info.other} other text record{info.other === 1 ? '' : 's'}
                        </Muted>
                    )}
                </Fact>
            )}
            <Fact label="Certificates">
                {info.caa.length ? (
                    <>
                        <p className="text-sm">Only these may issue them:</p>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {info.caa.map((c) => (
                                <Tag key={c}>{c}</Tag>
                            ))}
                        </div>
                    </>
                ) : (
                    <p className="text-sm">No CAA records: any certificate authority may issue.</p>
                )}
            </Fact>
        </div>
    );
}

/** Every record, one dense row each; filter by type. */
function Records({ result }: { result: Result }) {
    const found = result.results.filter((r) => r.records.length);
    const missing = result.results.filter((r) => !r.records.length);
    const [filter, setFilter] = useState<'all' | DnsType>('all');
    const shown = filter === 'all' ? found : found.filter((r) => r.type === filter);
    const total = found.reduce((n, r) => n + r.records.length, 0);
    return (
        <>
            <div className="flex shrink-0 items-center gap-2 border-b border-slate-200 px-4 py-2 dark:border-white/10">
                <Chips
                    label="Record type"
                    value={found.some((r) => r.type === filter) ? filter : 'all'}
                    onChange={setFilter}
                    items={[
                        { value: 'all' as const, label: `All · ${total}` },
                        ...found.map((r) => ({
                            value: r.type,
                            label: `${r.type} · ${r.records.length}`,
                            title: ABOUT[r.type],
                        })),
                    ]}
                />
            </div>
            <div className="min-h-0 flex-1 lg:overflow-y-auto">
                <ul
                    key={filter}
                    className="sec-cascade divide-y divide-slate-100 dark:divide-white/5"
                    aria-label="Records"
                >
                    {shown.flatMap((r) =>
                        r.records.map((rec, i) => (
                            <li
                                key={`${r.type}${i}`}
                                className="sec-row group relative grid grid-cols-[3.25rem_minmax(0,1fr)_auto] items-start gap-x-3 px-4 py-2 hover:bg-slate-50 dark:hover:bg-white/5"
                            >
                                <span
                                    className="pt-0.5 font-mono text-xs font-semibold text-slate-500 dark:text-slate-400"
                                    title={ABOUT[r.type]}
                                >
                                    {r.type}
                                </span>
                                <div className="min-w-0 pt-0.5">
                                    <p className="font-mono text-xs break-all text-slate-900 dark:text-white">
                                        {rec.priority !== undefined && (
                                            <span
                                                className="mr-2 text-slate-400"
                                                title="Priority: lowest first"
                                            >
                                                {rec.priority}
                                            </span>
                                        )}
                                        {rec.value}
                                    </p>
                                    {rec.extra && (
                                        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                                            {rec.extra.map(([k, v]) => `${k} ${v}`).join(' · ')}
                                        </p>
                                    )}
                                </div>
                                <span
                                    className="pt-0.5 text-xs text-slate-400 tabular-nums"
                                    title={
                                        rec.ttl !== undefined ? `TTL ${rec.ttl} seconds` : undefined
                                    }
                                >
                                    {ttl(rec.ttl)}
                                </span>
                                <span className="absolute top-1/2 right-3 -translate-y-1/2 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100 [@media(hover:none)]:hidden">
                                    <CopyChip text={rec.value} what={`${r.type} record`} iconOnly />
                                </span>
                            </li>
                        )),
                    )}
                </ul>
                {filter === 'all' && missing.length > 0 && (
                    <p className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                        No records:{' '}
                        {missing
                            .map(
                                (r) =>
                                    `${r.type}${r.error && r.error !== 'NXDOMAIN' ? ` (${r.error})` : ''}`,
                            )
                            .join(', ')}
                    </p>
                )}
            </div>
        </>
    );
}

/** Look up a domain's records at public resolvers: what they mean on the left, every record on the right. */
export default function DnsLookup({ operation }: { operation: Operation }) {
    const lookup = useServerFn(lookupDns);
    const [name, setName] = usePreference('dns.name', '');
    const [type, setType] = usePreference<'all' | DnsType>('dns.type', 'all');
    const [result, setResult] = useState<Result | null>(null);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);

    const run = async (value = name, kind = type) => {
        const q = value
            .trim()
            .replace(/^https?:\/\//, '')
            .replace(/[/?#].*$/, '');
        if (!q) return;
        setBusy(true);
        setError('');
        try {
            // An IP address only has a PTR record worth asking for
            const isIp = /^[\d.]+$|:/.test(q);
            const types = kind === 'all' ? (isIp ? (['PTR'] as DnsType[]) : COMMON) : [kind];
            setResult(await lookup({ data: { name: q, types } }));
        } catch (e) {
            setResult(null);
            setError((e as Error).message || 'The lookup failed');
        } finally {
            setBusy(false);
        }
    };

    const info = useMemo(() => (result?.exists ? readDns(result.results) : null), [result]);
    // A summary helps only when the common types were asked for
    const summarise = !!info && result!.results.length > 1;

    const { publish } = operation;
    useEffect(() => {
        const found = result?.results.filter((r) => r.records.length) ?? [];
        publish(
            found.length
                ? {
                      cards: found.flatMap((r) =>
                          r.records.map((rec) => ({
                              label: r.type,
                              text:
                                  rec.priority !== undefined
                                      ? `${rec.priority} ${rec.value}`
                                      : rec.value,
                              ...(rec.ttl !== undefined && { detail: `TTL ${rec.ttl}s` }),
                              group: r.type,
                          })),
                      ),
                      text: found
                          .flatMap((r) =>
                              r.records.map(
                                  (rec) =>
                                      `${result!.name}\t${rec.ttl ?? ''}\tIN\t${r.type}\t${rec.priority !== undefined ? `${rec.priority} ` : ''}${rec.value}`,
                              ),
                          )
                          .join('\n'),
                  }
                : undefined,
        );
    }, [publish, result]);

    const sample = () => {
        setName('github.com');
        setType('all');
        void run('github.com', 'all');
    };
    const anyFound = result?.results.some((r) => r.records.length) ?? false;
    return (
        <Card label="DNS lookup">
            <Bar
                className="gap-x-3"
                actions={
                    <>
                        {anyFound && (
                            <ResultActions operation={operation} filename="dns-records.txt" />
                        )}
                        <Button
                            variant="primary"
                            size="sm"
                            className="px-3"
                            disabled={busy || !name.trim()}
                            onClick={() => void run()}
                        >
                            <HugeiconsIcon icon={Search01Icon} size={14} />
                            {busy ? 'Looking up…' : 'Look up'}
                        </Button>
                    </>
                }
            >
                <TextBox
                    label="Domain"
                    icon={GlobalSearchIcon}
                    value={name}
                    onChange={setName}
                    onEnter={() => void run()}
                    placeholder="A domain (example.com) or an IP for its PTR"
                    mono
                    className="sm:max-w-md"
                />
                <BarSelect label="Records" value={type} onChange={setType} options={TYPE_OPTIONS} />
                {result && (
                    <span className="hidden text-xs text-slate-500 lg:inline dark:text-slate-400">
                        {result.time} ms · {result.resolver}
                    </span>
                )}
            </Bar>
            <Motion
                motionKey={
                    busy
                        ? 'busy'
                        : error
                          ? 'error'
                          : result
                            ? `${result.name}${result.time}`
                            : 'empty'
                }
                className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:overflow-hidden"
            >
                {busy ? (
                    <WorkSkeleton kind="dns" label="Asking the resolvers…" />
                ) : error ? (
                    <div className="p-4">
                        <ToolError message={error} />
                    </div>
                ) : !result ? (
                    <Empty
                        task="dns-lookup"
                        title="The domain’s records will appear here"
                        onSample={sample}
                    >
                        Type a domain and press Look up. Records come from public resolvers
                        (Cloudflare 1.1.1.1, then Google 8.8.8.8), not from your network.
                    </Empty>
                ) : !result.exists ? (
                    <div className="p-4">
                        <ToolError
                            message={`${result.name} doesn’t exist (NXDOMAIN): no resolver knows this name.`}
                        />
                    </div>
                ) : !anyFound ? (
                    <p className="p-6 text-center text-sm text-slate-500 dark:text-slate-400">
                        {result.name} exists, but has no{' '}
                        {result.results.map((r) => r.type).join(', ')} records.
                    </p>
                ) : (
                    <div
                        className={cn(
                            'grid lg:min-h-0 lg:flex-1',
                            summarise && 'lg:grid-cols-[22rem_minmax(0,1fr)]',
                        )}
                    >
                        {summarise && info && (
                            <aside
                                aria-label="What the records say"
                                className="border-b border-slate-200 lg:overflow-y-auto lg:border-r lg:border-b-0 dark:border-white/10"
                            >
                                <Summary info={info} />
                            </aside>
                        )}
                        <div className="flex min-w-0 flex-col lg:min-h-0">
                            <Records result={result} />
                        </div>
                    </div>
                )}
            </Motion>
        </Card>
    );
}

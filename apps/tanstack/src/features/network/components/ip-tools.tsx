import { Location01Icon, NetworkIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useServerFn } from '@tanstack/react-start';
import { useEffect, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import type { TaskId } from '@/features/json/tasks/registry';
import { ResultActions, ToolError } from '@/features/security/components/security-results';
import { Bar, Card, Empty, Motion } from '@/features/security/components/security-ui';
import type { Operation } from '@/features/security/components/security-workspace';
import { usePreference } from '@/features/utilities/preferences';
import { rowsReport, TextBox, ValueRows, type ValueRow } from '@/features/utilities/components/kit';
import { cn } from '@/lib/utils';

import {
    binaryIp,
    countLabel,
    expandIp,
    formatIp,
    kindOf,
    parseIp,
    parseSubnet,
    reverseName,
} from '../ip';
import { myAddress } from '../network.functions';

/** Fetches this visit's public address (the server sees it; the browser can't). */
function MyIpButton({ onIp }: { onIp: (ip: string) => void }) {
    const ask = useServerFn(myAddress);
    const [busy, setBusy] = useState(false);
    const [none, setNone] = useState(false);
    return (
        <Button
            variant="primary"
            size="sm"
            className="px-3"
            disabled={busy}
            title={
                none
                    ? 'No address arrived (running locally?)'
                    : 'Use the address this visit comes from'
            }
            onClick={async () => {
                setBusy(true);
                try {
                    const { ip } = await ask();
                    if (ip) onIp(ip);
                    else setNone(true);
                } finally {
                    setBusy(false);
                }
            }}
        >
            <HugeiconsIcon icon={Location01Icon} size={14} />
            {none ? 'Not available here' : 'My IP'}
        </Button>
    );
}

const KIND_TONE = (pub: boolean) =>
    pub
        ? 'bg-brand-50 text-brand-700 ring-brand-200 dark:bg-brand-500/10 dark:text-brand-300 dark:ring-brand-500/30'
        : 'bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-200 dark:ring-amber-500/30';

function Analyze({ operation }: { operation: Operation }) {
    const [input, setInput] = usePreference('ip.analyze', '');
    const ip = useMemo(() => (input.trim() ? parseIp(input) : null), [input]);
    const kind = ip ? kindOf(ip) : null;
    const rows = useMemo<ValueRow[]>(() => {
        if (!ip) return [];
        const v4 = ip.family === 4;
        return [
            { label: 'Address', value: formatIp(ip), detail: v4 ? 'IPv4' : 'IPv6, shortest form' },
            ...(!v4
                ? [{ label: 'Expanded', value: expandIp(ip), detail: 'All 32 hex digits' }]
                : []),
            { label: 'Integer', value: ip.value.toString(), detail: v4 ? '32-bit' : '128-bit' },
            { label: 'Hex', value: `0x${ip.value.toString(16).padStart(v4 ? 8 : 32, '0')}` },
            { label: 'Binary', value: binaryIp(ip) },
            ...(v4
                ? [{ label: 'As IPv6', value: `::ffff:${formatIp(ip)}`, detail: 'IPv4-mapped' }]
                : []),
            { label: 'Reverse DNS', value: reverseName(ip), detail: 'Name for a PTR lookup' },
        ];
    }, [ip]);

    const { publish } = operation;
    useEffect(() => {
        publish(
            rows.length && kind
                ? rowsReport([{ label: 'Kind', value: kind.kind, detail: kind.note }, ...rows])
                : undefined,
        );
    }, [kind, publish, rows]);

    const sample = () => setInput('2606:4700:4700::1111');
    return (
        <Card label="IP address analyzer">
            <Bar
                className="gap-x-3"
                actions={
                    <>
                        <MyIpButton onIp={setInput} />
                        {rows.length > 0 && (
                            <ResultActions operation={operation} filename="ip-address.txt" />
                        )}
                    </>
                }
            >
                <TextBox
                    label="IP address"
                    icon={Location01Icon}
                    value={input}
                    onChange={setInput}
                    placeholder="An IPv4 or IPv6 address, e.g. 192.168.1.10 or 2001:db8::1"
                    mono
                    className="sm:max-w-md"
                    invalid={input.trim() && !ip ? 'Not an IP address' : undefined}
                />
            </Bar>
            <Motion
                motionKey={ip ? formatIp(ip) : input.trim() ? 'error' : 'empty'}
                className="min-h-0 flex-1 overflow-y-auto"
            >
                {!input.trim() ? (
                    <Empty
                        task="ip-analyze"
                        title="What an address is will appear here"
                        onSample={sample}
                    >
                        Type an IPv4 or IPv6 address above, or use My IP. You’ll see its kind
                        (public, private, carrier-grade NAT…) and every way to write it.
                    </Empty>
                ) : !ip || !kind ? (
                    <div className="p-4">
                        <ToolError message="That isn’t an IP address. IPv4 looks like 192.168.1.10; IPv6 like 2001:db8::1." />
                    </div>
                ) : (
                    <>
                        <div className="flex flex-wrap items-center gap-3 px-4 py-4">
                            <span className="font-mono text-xl font-semibold text-slate-900 dark:text-white">
                                {formatIp(ip)}
                            </span>
                            <span
                                className={cn(
                                    'rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset',
                                    KIND_TONE(kind.public),
                                )}
                            >
                                {kind.kind}
                            </span>
                            <span className="text-sm text-slate-500 dark:text-slate-400">
                                {kind.note}
                            </span>
                        </div>
                        <ValueRows
                            rows={rows}
                            className="border-t border-slate-200 dark:border-white/10"
                        />
                    </>
                )}
            </Motion>
        </Card>
    );
}

function Cidr({ operation }: { operation: Operation }) {
    const [input, setInput] = usePreference('ip.cidr', '');
    const subnet = useMemo(() => (input.trim() ? parseSubnet(input) : null), [input]);
    const ok = subnet && !('error' in subnet) ? subnet : null;
    const rows = useMemo<ValueRow[]>(() => {
        if (!ok) return [];
        const v4 = ok.family === 4;
        return [
            {
                label: 'Network',
                value: `${formatIp(ok.network)}/${ok.prefix}`,
                detail: 'The subnet’s first address',
            },
            { label: v4 ? 'Broadcast' : 'Last address', value: formatIp(ok.last) },
            {
                label: 'Hosts',
                value: `${formatIp(ok.firstHost)} – ${formatIp(ok.lastHost)}`,
                detail:
                    v4 && ok.prefix < 31
                        ? 'Network and broadcast set aside'
                        : 'Every address is usable',
            },
            {
                label: 'Addresses',
                value: countLabel(ok.size),
                detail: `${countLabel(ok.usable)} usable`,
            },
            {
                label: 'Mask',
                value: v4 ? formatIp(ok.mask) : `/${ok.prefix}`,
                detail: v4 ? `/${ok.prefix}` : 'IPv6 writes masks as a prefix',
            },
            ...(v4
                ? [{ label: 'Wildcard', value: formatIp(ok.wildcard), detail: 'For ACLs and OSPF' }]
                : []),
            { label: 'Kind', value: kindOf(ok.network).kind, plain: true },
        ];
    }, [ok]);

    const { publish } = operation;
    useEffect(() => {
        publish(rows.length ? rowsReport(rows, input.trim()) : undefined);
    }, [input, publish, rows]);

    const total = ok ? (ok.family === 4 ? 32 : 128) : 0;
    const sample = () => setInput('192.168.10.37/26');
    return (
        <Card label="CIDR calculator">
            <Bar
                className="gap-x-3"
                actions={
                    rows.length > 0 && <ResultActions operation={operation} filename="subnet.txt" />
                }
            >
                <TextBox
                    label="Subnet"
                    icon={NetworkIcon}
                    value={input}
                    onChange={setInput}
                    placeholder="e.g. 10.0.0.0/16, 192.168.1.10 255.255.255.0 or 2001:db8::/48"
                    mono
                    className="sm:max-w-md"
                    invalid={subnet && 'error' in subnet ? 'Not a subnet' : undefined}
                />
            </Bar>
            <Motion
                motionKey={
                    ok ? `${formatIp(ok.network)}/${ok.prefix}` : input.trim() ? 'error' : 'empty'
                }
                className="min-h-0 flex-1 overflow-y-auto"
            >
                {!input.trim() ? (
                    <Empty
                        task="ip-cidr"
                        title="The subnet’s range will appear here"
                        onSample={sample}
                    >
                        Type an address with a prefix (10.0.0.0/16) or a mask (10.0.0.0
                        255.255.0.0), IPv4 or IPv6.
                    </Empty>
                ) : !ok ? (
                    <div className="p-4">
                        <ToolError
                            message={subnet && 'error' in subnet ? subnet.error : 'Not a subnet'}
                        />
                    </div>
                ) : (
                    <>
                        <div className="grid gap-2 px-4 py-4">
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                                <span className="font-semibold text-brand-700 dark:text-brand-300">
                                    {ok.prefix} network bits
                                </span>{' '}
                                · {total - ok.prefix} host bits
                            </p>
                            {/* One cell per bit: network bits fixed, host bits free */}
                            <div
                                className={cn(
                                    'grid gap-px',
                                    ok.family === 4 ? 'grid-cols-32' : 'grid-cols-64',
                                )}
                                aria-hidden
                            >
                                {Array.from({ length: total }, (_, i) => (
                                    <span
                                        key={i}
                                        className={cn(
                                            'h-3 rounded-[2px]',
                                            i < ok.prefix
                                                ? 'bg-brand-500'
                                                : 'bg-slate-200 dark:bg-white/15',
                                            ok.family === 4 && i % 8 === 7 && i < 31 && 'mr-1',
                                        )}
                                    />
                                ))}
                            </div>
                        </div>
                        <ValueRows
                            rows={rows}
                            className="border-t border-slate-200 dark:border-white/10"
                        />
                    </>
                )}
            </Motion>
        </Card>
    );
}

export default function IpTools({ task, operation }: { task: TaskId; operation: Operation }) {
    return task === 'ip-cidr' ? <Cidr operation={operation} /> : <Analyze operation={operation} />;
}

import { GlobalSearchIcon, Search01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { Link } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Centered } from '@/features/json/components/result/states';
import { taskLink } from '@/features/json/tasks/registry';
import { ResultActions, ToolError } from '@/features/security/components/security-results';
import { Bar, Card, Empty, Motion } from '@/features/security/components/security-ui';
import type { Operation } from '@/features/security/components/security-workspace';
import { WorkSkeleton } from '@/features/security/components/skeletons';
import { TextBox } from '@/features/utilities/components/kit';
import { usePreference, useUtilityPreferences } from '@/features/utilities/preferences';
import { hostError } from '@/lib/validate';

import { lookupWhois } from '../network.functions';
import { fromNow, type RdapInfo } from '../rdap';
import { Band, Fact, type Level, Muted } from './facts';
import { useHandedInput } from '@/features/library/paste-input';

type Result = Awaited<ReturnType<typeof lookupWhois>>;

const date = (iso: string) =>
    iso ? new Date(iso).toUTCString().replace(/ \d\d:\d\d:\d\d GMT$/, '') : '';
const expiryLevel = (iso: string): Level | undefined => {
    if (!iso) return undefined;
    const days = (Date.parse(iso) - Date.now()) / 86_400_000;
    return days < 0 ? 'bad' : days < 30 ? 'warn' : 'good';
};

function reportText(domain: string, i: RdapInfo, server: string) {
    return [
        domain,
        `Registrar: ${i.registrar?.name ?? 'not given'}${i.registrar?.ianaId ? ` (IANA ${i.registrar.ianaId})` : ''}`,
        i.created ? `Created: ${i.created}` : null,
        i.updated ? `Updated: ${i.updated}` : null,
        i.expires ? `Expires: ${i.expires} (${fromNow(i.expires)})` : null,
        `DNSSEC: ${i.dnssec === null ? 'not stated' : i.dnssec ? 'signed' : 'not signed'}`,
        '',
        'Status:',
        ...i.status.map((s) => `  ${s.code}${s.meaning ? ` · ${s.meaning}` : ''}`),
        '',
        'Name servers:',
        ...i.nameservers.map((n) => `  ${n}`),
        '',
        `Source: ${server}`,
    ]
        .filter((l) => l !== null)
        .join('\n');
}

/** A domain's registration from its registry over RDAP: who holds it, until when, and how it is locked. */
export default function WhoisLookup({ operation }: { operation: Operation }) {
    const lookup = useServerFn(lookupWhois);
    const setPref = useUtilityPreferences((s) => s.set);
    const [domain, setDomain] = usePreference('whois.domain', '');
    const [result, setResult] = useState<Result | null>(null);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const invalid = hostError(domain);

    const run = async () => {
        if (invalid) return;
        setBusy(true);
        setError('');
        try {
            setResult(await lookup({ data: { domain } }));
        } catch (e) {
            setResult(null);
            setError((e as Error).message || 'The lookup failed');
        } finally {
            setBusy(false);
        }
    };

    useHandedInput(operation.initialInput, domain, setDomain, () => void run());

    const { publish } = operation;
    useEffect(() => {
        publish(
            result?.status === 'found'
                ? {
                      cards: [],
                      text: reportText(result.domain, result.info, result.server),
                      title: `${result.domain} · WHOIS`,
                  }
                : undefined,
        );
    }, [publish, result]);

    const found = result?.status === 'found' ? result : null;
    const i = found?.info;
    return (
        <Card label="WHOIS lookup">
            <Bar
                className="gap-x-3"
                actions={
                    <>
                        {found && <ResultActions operation={operation} filename="whois.txt" />}
                        <Button
                            variant="primary"
                            size="sm"
                            className="px-3"
                            disabled={busy || !!invalid}
                            title={invalid || undefined}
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
                    invalid={domain.trim() ? invalid || undefined : undefined}
                    value={domain}
                    onChange={setDomain}
                    onEnter={() => void run()}
                    placeholder="A domain, like example.com"
                    mono
                    className="sm:max-w-md"
                />
                {found && (
                    <span className="hidden truncate text-xs text-slate-500 lg:inline dark:text-slate-400">
                        {new URL(found.server).host}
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
                            ? `${result.status}${result.domain}`
                            : 'empty'
                }
                className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:overflow-hidden"
            >
                {busy ? (
                    <WorkSkeleton kind="lookup" label="Asking the registry…" />
                ) : error ? (
                    <div className="p-4">
                        <ToolError message={error} />
                    </div>
                ) : !result ? (
                    <Empty task="whois-lookup" title="The domain’s registration will appear here">
                        Type a domain and press Look up. The answer comes from its registry over
                        RDAP, the modern WHOIS.
                    </Empty>
                ) : result.status === 'no-rdap' ? (
                    <Centered
                        icon={GlobalSearchIcon}
                        tone="slate"
                        title="This registry has no RDAP"
                    >
                        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                            The registry for .{result.domain.split('.').pop()} doesn’t offer RDAP,
                            so its records can’t be read here. Its own website usually has a WHOIS
                            search.
                        </p>
                    </Centered>
                ) : result.status === 'not-found' ? (
                    <Centered
                        icon={GlobalSearchIcon}
                        tone="slate"
                        title={`${result.domain} isn’t registered`}
                    >
                        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                            The registry has no record of it, so it may be free to register. Check
                            the spelling, or try the domain without a subdomain.
                        </p>
                    </Centered>
                ) : (
                    i && (
                        <div className="grid lg:min-h-0 lg:flex-1 lg:grid-cols-[22rem_minmax(0,1fr)]">
                            <aside
                                aria-label="Registration"
                                className="sec-cascade border-b border-slate-200 lg:overflow-y-auto lg:border-r lg:border-b-0 dark:border-white/10"
                            >
                                <Fact label="Registrar">
                                    <p className="text-sm font-medium">
                                        {i.registrar?.name || 'Not given'}
                                    </p>
                                    {i.registrar?.ianaId && (
                                        <Muted>IANA ID {i.registrar.ianaId}</Muted>
                                    )}
                                    {i.registrar?.abuse && (
                                        <Muted>Abuse: {i.registrar.abuse}</Muted>
                                    )}
                                </Fact>
                                <Fact label="Expires" level={expiryLevel(i.expires)}>
                                    <p className="text-sm font-medium">
                                        {i.expires
                                            ? `${date(i.expires)} · ${fromNow(i.expires)}`
                                            : 'Not given'}
                                    </p>
                                </Fact>
                                <Fact label="Created">
                                    <p className="text-sm">
                                        {i.created
                                            ? `${date(i.created)} · ${fromNow(i.created)}`
                                            : 'Not given'}
                                    </p>
                                </Fact>
                                {i.updated && (
                                    <Fact label="Updated">
                                        <p className="text-sm">
                                            {date(i.updated)} · {fromNow(i.updated)}
                                        </p>
                                    </Fact>
                                )}
                                <Fact
                                    label="DNSSEC"
                                    level={
                                        i.dnssec ? 'good' : i.dnssec === false ? 'warn' : undefined
                                    }
                                >
                                    <p className="text-sm">
                                        {i.dnssec === null
                                            ? 'The registry doesn’t say.'
                                            : i.dnssec
                                              ? 'Signed: answers about it can be verified.'
                                              : 'Not signed.'}
                                    </p>
                                </Fact>
                            </aside>
                            <div className="min-w-0 lg:overflow-y-auto">
                                <Band>Status · {i.status.length}</Band>
                                <ul className="sec-cascade divide-y divide-slate-100 dark:divide-white/5">
                                    {i.status.map((s) => (
                                        <li key={s.code} className="sec-row px-4 py-2">
                                            <p className="font-mono text-xs font-semibold">
                                                {s.code}
                                            </p>
                                            {s.meaning && <Muted>{s.meaning}</Muted>}
                                        </li>
                                    ))}
                                </ul>
                                <Band>Name servers · {i.nameservers.length}</Band>
                                <ul className="sec-cascade divide-y divide-slate-100 dark:divide-white/5">
                                    {i.nameservers.length ? (
                                        i.nameservers.map((n) => (
                                            <li key={n} className="sec-row px-4 py-2">
                                                <Link
                                                    {...taskLink('dns-lookup')}
                                                    onClick={() => setPref('dns.name', n)}
                                                    title={`Look up ${n} in the DNS tool`}
                                                    className="font-mono text-xs text-brand-700 hover:underline dark:text-brand-300"
                                                >
                                                    {n}
                                                </Link>
                                            </li>
                                        ))
                                    ) : (
                                        <li className="px-4 py-2 text-xs text-slate-500">
                                            None: the domain doesn’t resolve.
                                        </li>
                                    )}
                                </ul>
                            </div>
                        </div>
                    )
                )}
            </Motion>
        </Card>
    );
}

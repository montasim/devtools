import { LockKeyIcon, Search01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useServerFn } from '@tanstack/react-start';
import { useEffect, useState } from 'react';
import { decodeCertificate, type DecodedCert } from '@legacy/cert-decoder/utils/cert-parser';

import { Button } from '@/components/ui/button';
import { CopyChip } from '@/features/json/components/result/cards-view';
import { ResultActions, ToolError } from '@/features/security/components/security-results';
import { Bar, Card, Empty, Motion } from '@/features/security/components/security-ui';
import type { Operation } from '@/features/security/components/security-workspace';
import { WorkSkeleton } from '@/features/security/components/skeletons';
import { NumberField, TextBox } from '@/features/utilities/components/kit';
import { usePreference } from '@/features/utilities/preferences';
import { hostError } from '@/lib/validate';

import { checkTls } from '../network.functions';
import { expiryLevel, expiryWords, OLD_TLS, tlsLabel, trustWords } from '../tls';
import type { ChatViewProps } from '@/features/ai/workspace/chat-views/types';

import { ChatFrame } from './chat-frame';
import { Band, Fact, Muted, Tag } from './facts';
import { useHandedInput } from '@/features/library/paste-input';

type Result = Awaited<ReturnType<typeof checkTls>>;

const cn = (c: DecodedCert, which: 'subject' | 'issuer') =>
    c[which].find((f) => f.label === 'CN')?.value ||
    c[which].find((f) => f.label === 'O')?.value ||
    '(no name)';
const role = (i: number, c: DecodedCert) =>
    i === 0 ? 'Server certificate' : cn(c, 'subject') === cn(c, 'issuer') ? 'Root' : 'Intermediate';
const day = (s: string) => new Date(s.replace(' UTC', 'Z')).toISOString().slice(0, 10);

/** The report as text: Copy, Download, Save and Share. */
function reportText(r: Result, chain: DecodedCert[]) {
    const lines = [
        `${r.host}:${r.port} (${r.address})`,
        `${expiryWords(r.daysLeft)} (${r.validTo.slice(0, 10)})`,
        `Trusted: ${r.trusted ? 'yes' : `no, ${trustWords(r.trustError)}`}`,
        `Hostname: ${r.hostnameMatch ? 'matches' : `doesn’t match, ${r.hostnameError}`}`,
        `Connection: ${tlsLabel(r.protocol)} · ${r.cipher}`,
        `Versions: ${Object.entries(r.versions)
            .map(([v, ok]) => `${tlsLabel(v)} ${ok ? 'yes' : 'no'}`)
            .join(', ')}`,
        '',
        ...chain.flatMap((c, i) => [
            `${i + 1}. ${role(i, c)}: ${cn(c, 'subject')}`,
            `   Issuer: ${cn(c, 'issuer')}`,
            `   Valid: ${day(c.notBefore)} to ${day(c.notAfter)}`,
            `   Key: ${key(c)} · ${c.signatureAlgorithm}`,
            `   SHA-256: ${c.fingerprintSHA256}`,
        ]),
    ];
    return lines.join('\n');
}

type Facts = Pick<
    Result,
    | 'host'
    | 'daysLeft'
    | 'validTo'
    | 'trusted'
    | 'trustError'
    | 'hostnameMatch'
    | 'hostnameError'
    | 'protocol'
    | 'cipher'
    | 'versions'
>;

export function Summary({ r }: { r: Facts }) {
    const old = OLD_TLS.filter((v) => r.versions[v as keyof Result['versions']]);
    return (
        <div className="sec-cascade">
            <Fact label="Expiry" level={expiryLevel(r.daysLeft)}>
                <p className="text-sm font-medium">{expiryWords(r.daysLeft)}</p>
                <Muted>{new Date(r.validTo).toUTCString()}</Muted>
            </Fact>
            <Fact label="Trusted" level={r.trusted ? 'good' : 'bad'}>
                <p className="text-sm">
                    {r.trusted
                        ? 'Yes: the chain leads to a root browsers trust.'
                        : trustWords(r.trustError)}
                </p>
            </Fact>
            <Fact label="Hostname" level={r.hostnameMatch ? 'good' : 'bad'}>
                <p className="text-sm">
                    {r.hostnameMatch
                        ? `The certificate covers ${r.host}.`
                        : `The certificate doesn’t cover ${r.host}.`}
                </p>
                {!r.hostnameMatch && <Muted>{r.hostnameError}</Muted>}
            </Fact>
            <Fact label="Connection">
                <p className="text-sm font-medium">{tlsLabel(r.protocol)}</p>
                <Muted>{r.cipher}</Muted>
            </Fact>
            <Fact label="TLS versions" level={old.length ? 'warn' : 'good'}>
                <div className="flex flex-wrap gap-1.5">
                    {Object.entries(r.versions).map(([v, ok]) => (
                        <Tag key={v} title={ok ? 'Accepted' : 'Refused'}>
                            <span className={ok ? '' : 'text-slate-400 line-through'}>
                                {tlsLabel(v)}
                            </span>
                        </Tag>
                    ))}
                </div>
                {old.length > 0 && (
                    <Muted>
                        Still accepts {old.map(tlsLabel).join(' and ')}: these are retired and
                        should be turned off.
                    </Muted>
                )}
            </Fact>
        </div>
    );
}

const key = (c: DecodedCert) =>
    [c.publicKeyAlgorithm, c.publicKeySize !== 'unknown' && c.publicKeySize]
        .filter(Boolean)
        .join(' ');

export function Chain({
    chain,
    pems,
    names,
}: {
    chain: DecodedCert[];
    pems: string[];
    names: string[];
}) {
    return (
        <div className="sec-cascade">
            {chain.map((c, i) => {
                return (
                    <section key={c.fingerprintSHA256} className="sec-row">
                        <Band>
                            {i + 1}. {role(i, c)}
                        </Band>
                        <div className="group relative grid gap-1 px-4 py-3">
                            <p className="pr-10 font-mono text-sm break-all">{cn(c, 'subject')}</p>
                            <Muted>Issued by {cn(c, 'issuer')}</Muted>
                            <Muted>
                                {day(c.notBefore)} to {day(c.notAfter)} · {key(c)} ·{' '}
                                {c.signatureAlgorithm}
                            </Muted>
                            {i === 0 && names.length > 0 && (
                                <Muted>Covers {names.join(', ')}</Muted>
                            )}
                            <Muted>SHA-256 {c.fingerprintSHA256}</Muted>
                            <span className="absolute top-3 right-3">
                                <CopyChip text={pems[i]} what="certificate (PEM)" iconOnly />
                            </span>
                        </div>
                    </section>
                );
            })}
        </div>
    );
}

/** The check in the AI Workspace chat: the facts, then the chain decoded as the page decodes it. */
export function SslChatView({
    data,
}: ChatViewProps<Facts & { names: string[]; chain: { pem: string }[] }>) {
    const [chain, setChain] = useState<DecodedCert[] | null>(null);
    useEffect(() => {
        let live = true;
        void Promise.all(data.chain.map((c) => decodeCertificate(c.pem))).then(
            (c) => live && setChain(c),
        );
        return () => {
            live = false;
        };
    }, [data.chain]);
    return (
        <ChatFrame>
            <div className="border-b border-slate-200 dark:border-white/10">
                <Summary r={data} />
            </div>
            {chain ? (
                <Chain chain={chain} pems={data.chain.map((c) => c.pem)} names={data.names} />
            ) : (
                <span className="sk m-4 block h-24 rounded-lg" />
            )}
        </ChatFrame>
    );
}

/** Connect to a host as a browser would and report its certificate, chain and TLS setup. */
export default function SslCheck({ operation }: { operation: Operation }) {
    const check = useServerFn(checkTls);
    const [host, setHost] = usePreference('ssl.host', '');
    const [port, setPort] = usePreference('ssl.port', 443);
    const [result, setResult] = useState<Result | null>(null);
    const [chain, setChain] = useState<DecodedCert[]>([]);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const invalid =
        hostError(host) ||
        (Number.isInteger(port) && port >= 1 && port <= 65535 ? '' : 'The port is 1 to 65535');

    const run = async () => {
        if (invalid) return;
        setBusy(true);
        setError('');
        try {
            const r = await check({ data: { host, port } });
            setChain(await Promise.all(r.chain.map((p) => decodeCertificate(p))));
            setResult(r);
        } catch (e) {
            setResult(null);
            setError((e as Error).message || 'The check failed');
        } finally {
            setBusy(false);
        }
    };

    useHandedInput(operation.initialInput, host, setHost, () => void run());

    const { publish } = operation;
    useEffect(() => {
        publish(
            result
                ? {
                      cards: [],
                      text: reportText(result, chain),
                      title: `${result.host} · ${expiryWords(result.daysLeft)}`,
                  }
                : undefined,
        );
    }, [publish, result, chain]);

    return (
        <Card label="SSL/TLS check">
            <Bar
                className="gap-x-3"
                actions={
                    <>
                        {result && (
                            <ResultActions operation={operation} filename="ssl-report.txt" />
                        )}
                        <Button
                            variant="primary"
                            size="sm"
                            className="px-3"
                            disabled={busy || !!invalid}
                            title={invalid || undefined}
                            onClick={() => void run()}
                        >
                            <HugeiconsIcon icon={Search01Icon} size={14} />
                            {busy ? 'Checking…' : 'Check'}
                        </Button>
                    </>
                }
            >
                <TextBox
                    label="Host"
                    icon={LockKeyIcon}
                    invalid={host.trim() ? hostError(host) || undefined : undefined}
                    value={host}
                    onChange={setHost}
                    onEnter={() => void run()}
                    placeholder="A domain, like example.com"
                    mono
                    className="sm:max-w-md"
                />
                <NumberField label="Port" value={port} onChange={setPort} min={1} max={65535} />
                {result && (
                    <span className="hidden text-xs text-slate-500 lg:inline dark:text-slate-400">
                        {result.time} ms · {result.address}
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
                            ? `${result.host}${result.time}`
                            : 'empty'
                }
                className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:overflow-hidden"
            >
                {busy ? (
                    <WorkSkeleton kind="lookup" label="Connecting and trying each TLS version…" />
                ) : error ? (
                    <div className="p-4">
                        <ToolError message={error} />
                    </div>
                ) : !result ? (
                    <Empty task="ssl-check" title="The certificate and TLS setup will appear here">
                        Type a domain and press Check. This server connects to it as a browser
                        would, reads the certificate chain and tries TLS 1.0 to 1.3 one by one.
                    </Empty>
                ) : (
                    <div className="grid lg:min-h-0 lg:flex-1 lg:grid-cols-[22rem_minmax(0,1fr)]">
                        <aside
                            aria-label="What the check found"
                            className="border-b border-slate-200 lg:overflow-y-auto lg:border-r lg:border-b-0 dark:border-white/10"
                        >
                            <Summary r={result} />
                        </aside>
                        <div aria-label="Certificate chain" className="min-w-0 lg:overflow-y-auto">
                            <Chain chain={chain} pems={result.chain} names={result.names} />
                        </div>
                    </div>
                )}
            </Motion>
        </Card>
    );
}

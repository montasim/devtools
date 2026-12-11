import { Link01Icon, Search01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useServerFn } from '@tanstack/react-start';
import { useEffect, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { ResultActions, ToolError } from '@/features/security/components/security-results';
import { Bar, Card, Empty, Motion } from '@/features/security/components/security-ui';
import type { Operation } from '@/features/security/components/security-workspace';
import { WorkSkeleton } from '@/features/security/components/skeletons';
import { TextBox } from '@/features/utilities/components/kit';
import { usePreference } from '@/features/utilities/preferences';
import { urlError } from '@/lib/validate';

import { securityCheck } from '../headers';
import { fetchHeaders } from '../network.functions';
import type { ChatViewProps } from '@/features/ai/workspace/chat-views/types';

import { ChatFrame } from './chat-frame';
import { Band, Fact, Muted } from './facts';
import { Scorecard } from './scorecard';
import { useHandedInput } from '@/features/library/paste-input';

type Fetched = Awaited<ReturnType<typeof fetchHeaders>>;

const withScheme = (s: string) =>
    /^[a-z]+:\/\//i.test(s.trim()) ? s.trim() : `https://${s.trim()}`;

/** The grade and tiles, what each check means, and the headers it read. */
export function SecurityReport({
    url,
    redirects,
    check,
}: {
    url: string;
    redirects: unknown[];
    check: ReturnType<typeof securityCheck>;
}) {
    return (
        <div aria-live="polite">
            {redirects.length > 0 && (
                <p className="border-b border-slate-200 px-4 py-2 text-xs text-slate-500 dark:border-white/10 dark:text-slate-400">
                    Checked <span className="font-mono">{url}</span>, where the address led.
                </p>
            )}
            <Scorecard findings={check.findings} />
            <Band>What each check means</Band>
            <div className="sec-cascade">
                {check.findings.map((f) => (
                    <Fact key={f.title} label={f.tile ?? f.title} level={f.level}>
                        <p className="text-sm font-medium">{f.title}</p>
                        <Muted>{f.detail}</Muted>
                    </Fact>
                ))}
            </div>
            <Band>Response headers · {check.headers.length}</Band>
            <ul className="divide-y divide-slate-100 dark:divide-white/5">
                {check.headers.map((h) => (
                    <li
                        key={`${h.name}${h.line}`}
                        className="grid grid-cols-[minmax(0,10rem)_minmax(0,1fr)] gap-x-4 px-4 py-2 sm:grid-cols-[minmax(0,16rem)_minmax(0,1fr)]"
                    >
                        <span className="truncate font-mono text-xs font-medium" title={h.name}>
                            {h.name}
                        </span>
                        <span className="font-mono text-xs break-all text-slate-700 dark:text-slate-200">
                            {h.value}
                        </span>
                    </li>
                ))}
            </ul>
        </div>
    );
}

/** The check in the AI Workspace chat: graded by the same engine from the headers fetched. */
export function SecurityHeadersChatView({
    data,
}: ChatViewProps<{ url: string; redirects: unknown[]; headers: [string, string][] }>) {
    const check = useMemo(() => securityCheck(data.headers, data.url), [data]);
    return (
        <ChatFrame>
            <SecurityReport url={data.url} redirects={data.redirects} check={check} />
        </ChatFrame>
    );
}

/** Fetch a page's response headers on the server and grade its security headers. */
export default function SecurityHeaders({ operation }: { operation: Operation }) {
    const fetchIt = useServerFn(fetchHeaders);
    const [url, setUrl] = usePreference('security-headers.url', '');
    const [got, setGot] = useState<Fetched | null>(null);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const invalid = url.trim() ? urlError(withScheme(url)) : 'Type an address';
    const check = useMemo(() => (got ? securityCheck(got.headers, got.url) : null), [got]);

    const run = async () => {
        if (invalid) return;
        setBusy(true);
        setError('');
        try {
            setGot(await fetchIt({ data: { url: url.trim() } }));
        } catch (e) {
            setGot(null);
            setError((e as Error).message || 'The check failed');
        } finally {
            setBusy(false);
        }
    };

    useHandedInput(operation.initialInput, url, setUrl, () => void run());

    const { publish } = operation;
    useEffect(() => {
        if (!got || !check) return publish(undefined);
        const lines = [
            `${got.url} · ${got.status} · grade ${check.grade}`,
            '',
            ...check.findings.map(
                (f) =>
                    `${f.level === 'good' ? '✓' : f.level === 'warn' ? '!' : '✗'} ${f.title}: ${f.status ?? f.detail}`,
            ),
            ...(check.findings.some((f) => f.fix)
                ? [
                      '',
                      'Add these headers:',
                      ...check.findings.flatMap((f) => (f.fix ? [f.fix, ''] : [])),
                  ]
                : []),
        ];
        publish({
            cards: [],
            text: lines.join('\n').trim(),
            title: `${new URL(got.url).host} · grade ${check.grade}`,
        });
    }, [publish, got, check]);

    return (
        <Card label="Security headers check">
            <Bar
                className="gap-x-3"
                actions={
                    <>
                        {got && (
                            <ResultActions operation={operation} filename="security-headers.txt" />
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
                    label="Address"
                    icon={Link01Icon}
                    invalid={url.trim() ? invalid || undefined : undefined}
                    value={url}
                    onChange={setUrl}
                    onEnter={() => void run()}
                    placeholder="A page, like https://example.com"
                    mono
                    className="sm:max-w-md"
                />
                {got && (
                    <span className="hidden text-xs text-slate-500 lg:inline dark:text-slate-400">
                        {got.status} · {got.time} ms
                        {got.redirects.length > 0 &&
                            ` · ${got.redirects.length} redirect${got.redirects.length > 1 ? 's' : ''}`}
                    </span>
                )}
            </Bar>
            <Motion
                motionKey={
                    busy ? 'busy' : error ? 'error' : got ? `${got.url}${got.time}` : 'empty'
                }
                className="flex min-h-0 flex-1 flex-col overflow-y-auto"
            >
                {busy ? (
                    <WorkSkeleton kind="lookup" label="Fetching the page’s headers…" />
                ) : error ? (
                    <div className="p-4">
                        <ToolError message={error} />
                    </div>
                ) : !got || !check ? (
                    <Empty
                        task="headers-security"
                        title="The security headers report will appear here"
                    >
                        Type a page’s address and press Check. This server fetches it, reads only
                        its response headers, and grades HSTS, CSP, framing and the rest, with the
                        line to add for each one missing.
                    </Empty>
                ) : (
                    <SecurityReport url={got.url} redirects={got.redirects} check={check} />
                )}
            </Motion>
        </Card>
    );
}

import {
    CheckmarkCircle02Icon,
    CancelCircleIcon,
    Link01Icon,
    PlayIcon,
    UserIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import {
    checkStunServer,
    DEFAULT_STUN_SERVERS,
    type IceCandidateInfo,
    type StunResult,
} from '@legacy/stun/utils/stun-checker';
import { checkTurnServer, type TurnResult } from '@legacy/turn/utils/turn-checker';
import { useEffect, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import type { TaskId } from '@/features/json/tasks/registry';
import { ResultActions, ToolError } from '@/features/security/components/security-results';
import { Bar, Card, Empty, Motion, SecretBox } from '@/features/security/components/security-ui';
import type { Operation } from '@/features/security/components/security-workspace';
import { WorkSkeleton } from '@/features/security/components/skeletons';
import { usePreference } from '@/features/utilities/preferences';
import { TextBox } from '@/features/utilities/components/kit';
import { GroupBand } from '@/features/utilities/components/reference-page';
import { cn } from '@/lib/utils';
import { iceError } from '@/lib/validate';

const TYPE: Record<IceCandidateInfo['type'], string> = {
    host: 'Host: this device’s own address',
    srflx: 'Server reflexive: your public address, as the STUN server saw it',
    relay: 'Relay: an address on the TURN server that forwards traffic',
    prflx: 'Peer reflexive',
    unknown: 'Other',
};
const TYPE_TONE: Record<string, string> = {
    host: 'bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-200',
    srflx: 'bg-sky-50 text-sky-700 dark:bg-sky-500/10 dark:text-sky-300',
    relay: 'bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-300',
};

function Candidates({ list }: { list: IceCandidateInfo[] }) {
    return (
        <section aria-label="ICE candidates">
            <GroupBand
                title="ICE candidates"
                count={String(list.length)}
                note="What a WebRTC peer would be offered"
            />
            {list.length ? (
                <ul className="sec-cascade divide-y divide-slate-100 dark:divide-white/5">
                    {list.map((c, i) => (
                        <li
                            key={i}
                            className="sec-row flex items-center gap-3 px-4 py-2 text-xs"
                            title={c.candidate}
                        >
                            <span
                                className={cn(
                                    'w-14 shrink-0 rounded-md px-1.5 py-0.5 text-center font-medium',
                                    TYPE_TONE[c.type] ?? TYPE_TONE.host,
                                )}
                                title={TYPE[c.type]}
                            >
                                {c.type}
                            </span>
                            <span className="min-w-0 flex-1 truncate font-mono text-slate-900 dark:text-white">
                                {c.ip}:{c.port}
                            </span>
                            <span className="shrink-0 text-slate-500 uppercase">{c.protocol}</span>
                        </li>
                    ))}
                </ul>
            ) : (
                <p className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                    None gathered.
                </p>
            )}
        </section>
    );
}

function Verdict({ ok, title, detail }: { ok: boolean; title: string; detail: string }) {
    return (
        <div
            className={cn(
                'flex items-center gap-3 px-4 py-3',
                ok ? 'bg-brand-50 dark:bg-brand-500/10' : 'bg-rose-50 dark:bg-rose-500/10',
            )}
        >
            <HugeiconsIcon
                icon={ok ? CheckmarkCircle02Icon : CancelCircleIcon}
                size={22}
                className={
                    ok ? 'text-brand-600 dark:text-brand-400' : 'text-rose-600 dark:text-rose-400'
                }
            />
            <div className="min-w-0">
                <p className="font-semibold text-slate-900 dark:text-white">{title}</p>
                <p className="text-xs text-slate-600 dark:text-slate-300">{detail}</p>
            </div>
        </div>
    );
}

/** One server or all the well-known ones at once: up or not, how fast, and the public address each sees. */
function Stun({ operation }: { operation: Operation }) {
    const [url, setUrl] = usePreference('stun.url', '');
    const [results, setResults] = useState<StunResult[] | null>(null);
    const [picked, setPicked] = useState('');
    const [busy, setBusy] = useState(false);

    const run = async (urls: string[]) => {
        setBusy(true);
        setPicked('');
        setResults(await Promise.all(urls.map((u) => checkStunServer(u.trim()))));
        setBusy(false);
    };
    const sorted = useMemo(
        () =>
            results?.toSorted(
                (a, b) => Number(b.success) - Number(a.success) || a.responseTime - b.responseTime,
            ),
        [results],
    );
    const current = sorted?.find((r) => r.stunUrl === picked) ?? sorted?.[0];

    const { publish } = operation;
    useEffect(() => {
        publish(
            sorted?.length
                ? {
                      cards: sorted.map((r) => ({
                          label: r.stunUrl,
                          text: r.success
                              ? `Up · ${r.responseTime} ms`
                              : `Down: ${r.error ?? 'no answer'}`,
                          detail: r.publicIps.join(', '),
                      })),
                      text: sorted
                          .map(
                              (r) =>
                                  `${r.stunUrl}\t${r.success ? 'up' : 'down'}\t${r.responseTime} ms\t${r.publicIps.join(' ')}`,
                          )
                          .join('\n'),
                  }
                : undefined,
        );
    }, [publish, sorted]);

    const up = sorted?.filter((r) => r.success).length ?? 0;
    return (
        <Card label="STUN checker">
            <Bar
                className="gap-x-3"
                actions={
                    <>
                        {sorted && (
                            <ResultActions operation={operation} filename="stun-check.txt" />
                        )}
                        <Button
                            data-guide="stun-all"
                            variant="outline"
                            size="sm"
                            disabled={busy}
                            onClick={() => void run(DEFAULT_STUN_SERVERS)}
                        >
                            Check all {DEFAULT_STUN_SERVERS.length} known
                        </Button>
                        <Button
                            data-guide="stun-check"
                            variant="primary"
                            size="sm"
                            className="px-3"
                            disabled={busy || !!iceError(url, 'stun')}
                            title={iceError(url, 'stun') || undefined}
                            onClick={() => void run([url])}
                        >
                            <HugeiconsIcon icon={PlayIcon} size={14} />
                            {busy ? 'Checking…' : 'Check'}
                        </Button>
                    </>
                }
            >
                <div
                    data-guide="stun-url"
                    className="flex min-w-0 flex-1 basis-full sm:max-w-md sm:basis-auto"
                >
                    <TextBox
                        label="STUN server"
                        icon={Link01Icon}
                        invalid={url.trim() ? iceError(url, 'stun') || undefined : undefined}
                        value={url}
                        onChange={setUrl}
                        onEnter={() => !iceError(url, 'stun') && void run([url])}
                        placeholder="stun:stun.l.google.com:19302"
                        mono
                    />
                </div>
            </Bar>
            <div data-guide="stun-result" className="flex min-h-0 flex-1 flex-col">
                <Motion
                    motionKey={
                        busy ? 'busy' : sorted ? sorted.map((r) => r.timestamp).join() : 'empty'
                    }
                    className="min-h-0 flex-1 overflow-y-auto"
                >
                    {busy ? (
                        <WorkSkeleton kind="stun" label="Asking the servers for your address…" />
                    ) : !sorted || !current ? (
                        <Empty
                            task="stun-check"
                            title="Which servers answer, and how fast, will appear here"
                        >
                            Type a stun: address, or check all the well-known public ones. It runs
                            WebRTC in your browser, so it shows what your network allows.
                        </Empty>
                    ) : (
                        <>
                            {sorted.length > 1 && (
                                <section aria-label="Servers">
                                    <GroupBand
                                        title="Servers"
                                        count={`${up} of ${sorted.length} up`}
                                    />
                                    <ul className="divide-y divide-slate-100 dark:divide-white/5">
                                        {sorted.map((r) => (
                                            <li key={r.stunUrl}>
                                                <button
                                                    type="button"
                                                    onClick={() => setPicked(r.stunUrl)}
                                                    aria-current={r === current}
                                                    className={cn(
                                                        'sec-row flex w-full items-center gap-3 px-4 py-2 text-left text-xs hover:bg-slate-50 dark:hover:bg-white/5',
                                                        r === current &&
                                                            'bg-brand-50/70 dark:bg-brand-500/10',
                                                    )}
                                                >
                                                    <span
                                                        className={cn(
                                                            'size-2 shrink-0 rounded-full',
                                                            r.success
                                                                ? 'bg-brand-500'
                                                                : 'bg-rose-500',
                                                        )}
                                                    />
                                                    <span className="min-w-0 flex-1 truncate font-mono text-slate-900 dark:text-white">
                                                        {r.stunUrl}
                                                    </span>
                                                    <span className="hidden font-mono text-slate-500 sm:inline">
                                                        {r.publicIps[0]}
                                                    </span>
                                                    {/* response-time bar: the slowest of all fills it */}
                                                    <span className="h-1.5 w-20 shrink-0 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
                                                        <span
                                                            className={cn(
                                                                'block h-full rounded-full',
                                                                r.success
                                                                    ? 'bg-sky-500'
                                                                    : 'bg-rose-300',
                                                            )}
                                                            style={{
                                                                width: `${(r.responseTime / Math.max(...sorted.map((x) => x.responseTime), 1)) * 100}%`,
                                                            }}
                                                        />
                                                    </span>
                                                    <span className="w-14 shrink-0 text-right text-slate-500 tabular-nums">
                                                        {r.responseTime} ms
                                                    </span>
                                                </button>
                                            </li>
                                        ))}
                                    </ul>
                                </section>
                            )}
                            <Verdict
                                ok={current.success}
                                title={
                                    current.success
                                        ? `${current.stunUrl} answers`
                                        : `${current.stunUrl} didn’t answer`
                                }
                                detail={
                                    current.success
                                        ? `In ${current.responseTime} ms. Your public address: ${current.publicIps.join(', ')}`
                                        : (current.error ??
                                          'No server-reflexive candidate: the server is down, or UDP is blocked here.')
                                }
                            />
                            <Candidates list={current.candidates} />
                        </>
                    )}
                </Motion>
            </div>
        </Card>
    );
}

/** How far the check got: this device's address, the public one the server saw, then the relay. */
function Steps({ result }: { result: TurnResult }) {
    const count = (type: IceCandidateInfo['type']) =>
        result.candidates.filter((c) => c.type === type);
    const host = count('host');
    const steps = [
        {
            title: 'Local address',
            ok: host.length > 0,
            detail: host.length
                ? `${host.length} on this device${host.some((c) => c.ip.endsWith('.local')) ? ' (hidden by the browser)' : ''}`
                : 'None gathered',
        },
        {
            title: 'Public address',
            ok: result.publicIps.length > 0,
            detail: result.publicIps.length
                ? `The server saw you as ${result.publicIps.join(', ')}`
                : 'Not seen: the server didn’t answer, or UDP is blocked',
        },
        {
            title: 'Relay allocated',
            ok: result.allocationSuccess,
            detail: result.allocationSuccess
                ? `Relaying from ${result.relayIps.join(', ')}`
                : 'Refused: wrong credentials, or relaying isn’t allowed',
        },
    ];
    return (
        <ol
            aria-label="How far the check got"
            className="sec-cascade grid border-b border-slate-200 sm:grid-cols-3 dark:border-white/10"
        >
            {steps.map((step, i) => (
                <li
                    key={step.title}
                    className="sec-row flex items-start gap-3 border-slate-200 px-4 py-3 not-last:border-b sm:not-last:border-r sm:not-last:border-b-0 dark:border-white/10"
                >
                    <span
                        className={cn(
                            'grid size-6 shrink-0 place-items-center rounded-full text-xs font-semibold',
                            step.ok
                                ? 'bg-brand-600 text-white'
                                : 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300',
                        )}
                    >
                        {step.ok ? '✓' : i + 1}
                    </span>
                    <span className="min-w-0">
                        <span className="block text-sm font-medium text-slate-900 dark:text-white">
                            {step.title}
                        </span>
                        <span className="block text-xs break-words text-slate-500 dark:text-slate-400">
                            {step.detail}
                        </span>
                    </span>
                </li>
            ))}
        </ol>
    );
}

/** Whether a TURN server allocates a relay with these credentials. The credential never leaves this tab. */
function Turn({ operation }: { operation: Operation }) {
    const [url, setUrl] = usePreference('turn.url', '');
    const [username, setUsername] = usePreference('turn.username', '');
    // The credential stays in memory: not saved, not shared
    const [credential, setCredential] = useState('');
    const [result, setResult] = useState<TurnResult | null>(null);
    const [busy, setBusy] = useState(false);
    const hasServer = !iceError(url, 'turn');
    const ready = hasServer && !!username.trim() && !!credential;

    const run = async () => {
        if (!ready || busy) return;
        setBusy(true);
        setResult(await checkTurnServer(url.trim(), username, credential));
        setBusy(false);
    };

    const { publish } = operation;
    useEffect(() => {
        publish(
            result
                ? {
                      cards: [
                          {
                              label: 'Server',
                              text: result.turnUrl,
                              detail: result.allocationSuccess ? 'Relay allocated' : 'No relay',
                          },
                          { label: 'Time', text: `${result.responseTime} ms` },
                          { label: 'Relay addresses', text: result.relayIps.join(', ') || 'none' },
                      ],
                      text: `${result.turnUrl}\t${result.allocationSuccess ? 'relay allocated' : 'no relay'}\t${result.responseTime} ms\t${result.relayIps.join(' ')}`,
                  }
                : undefined,
        );
    }, [publish, result]);

    return (
        <Card label="TURN checker">
            <Bar
                className="gap-x-3"
                actions={
                    <>
                        {result && (
                            <ResultActions operation={operation} filename="turn-check.txt" />
                        )}
                        {ready && (
                            <Button
                                data-guide="turn-check"
                                variant="primary"
                                size="sm"
                                className="btn-accent px-3"
                                disabled={busy}
                                onClick={() => void run()}
                            >
                                <HugeiconsIcon icon={PlayIcon} size={14} />
                                {busy ? 'Checking…' : 'Check'}
                            </Button>
                        )}
                    </>
                }
            >
                <div
                    data-guide="turn-url"
                    className="flex min-w-0 flex-1 basis-full sm:max-w-sm sm:basis-auto"
                >
                    <TextBox
                        label="TURN server"
                        icon={Link01Icon}
                        invalid={url.trim() ? iceError(url, 'turn') || undefined : undefined}
                        value={url}
                        onChange={setUrl}
                        onEnter={() => void run()}
                        placeholder="turn:turn.example.com:3478"
                        mono
                    />
                </div>
                {hasServer && (
                    <>
                        <div
                            data-guide="turn-username"
                            className="flex min-w-0 flex-1 basis-full sm:max-w-44 sm:basis-auto"
                        >
                            <TextBox
                                label="Username"
                                icon={UserIcon}
                                value={username}
                                onChange={setUsername}
                                placeholder="Username"
                            />
                        </div>
                        <div
                            data-guide="turn-credential"
                            className="flex min-w-0 flex-1 basis-full sm:max-w-56 sm:basis-auto"
                        >
                            <SecretBox
                                label="Credential"
                                value={credential}
                                onChange={setCredential}
                                placeholder="Credential (kept in this tab)"
                            />
                        </div>
                    </>
                )}
            </Bar>
            <div data-guide="turn-result" className="flex min-h-0 flex-1 flex-col">
                <Motion
                    motionKey={busy ? 'busy' : result ? String(result.timestamp) : 'empty'}
                    className="min-h-0 flex-1 overflow-y-auto"
                >
                    {busy ? (
                        <WorkSkeleton kind="turn" label="Asking the server for a relay…" />
                    ) : !result ? (
                        <Empty
                            task="turn-check"
                            title={
                                hasServer && !ready
                                    ? 'Enter the TURN credentials'
                                    : 'Whether the server relays will appear here'
                            }
                        >
                            {!hasServer
                                ? 'Enter a turn: or turns: address to reveal the credential fields.'
                                : ready
                                  ? 'Select Check to see whether the server allocates a relay.'
                                  : 'Fill in Username and Credential. Your credential stays in this tab.'}
                        </Empty>
                    ) : result.error && !result.candidates.length ? (
                        <div className="p-4">
                            <ToolError message={result.error} />
                        </div>
                    ) : (
                        <>
                            <Verdict
                                ok={result.allocationSuccess}
                                title={result.allocationSuccess ? 'Relay allocated' : 'No relay'}
                                detail={
                                    result.allocationSuccess
                                        ? `${result.turnUrl} relays traffic for these credentials.`
                                        : (result.error ??
                                          'Wrong credentials, a blocked port, or the server is down.')
                                }
                            />
                            <Steps result={result} />
                            <Candidates list={result.candidates} />
                        </>
                    )}
                </Motion>
            </div>
        </Card>
    );
}

export default function StunTurn({ task, operation }: { task: TaskId; operation: Operation }) {
    return task === 'turn-check' ? <Turn operation={operation} /> : <Stun operation={operation} />;
}

import { AlertCircleIcon, CheckmarkCircle02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useEffect, useMemo, useState } from 'react';

import type { ChatViewProps } from '@/features/ai/workspace/chat-views';
import { CodeView } from '@/features/json/components/result/code-view';
import { useHandedInput } from '@/features/library/paste-input';
import type { TaskId } from '@/features/json/tasks/registry';
import { BarSelect } from '@/features/security/components/security-ui';
import { FieldError } from '@/features/utilities/components/kit';
import { usePreference } from '@/features/utilities/preferences';
import { cn } from '@/lib/utils';

import {
    decodeJwt,
    isHmac,
    JWT_ALGS,
    jsonObject,
    jwtStatus,
    jwtWarnings,
    signJwt,
    timeClaims,
    verifyJwt,
    type DecodedJwt,
    type JwtAlg,
    type Verdict,
} from '../jwt';
import { ChatFrame } from './chat-frame';
import { ResultActions, ToolError } from './security-results';
import type { Operation, Report } from './security-workspace';
import { Empty, Motion, Panel, SecretBox, TextPane } from './security-ui';
import { WorkSkeleton } from './skeletons';
import { SplitMode, StatusNote, TaskSwitch, utf8Size } from './split-mode';
import { StatusSpacer } from '@/components/workspace/mode';

const pretty = (v: unknown) => JSON.stringify(v, null, 2);

/** What Save, Share and Email keep: the token and what it says. Never the secret or key. */
function decodedReport(token: string, d: DecodedJwt, verdict?: Verdict | null): Report {
    const claims = timeClaims(d.payload);
    const warnings = jwtWarnings(d);
    const cards = [
        { label: 'Header', text: pretty(d.header) },
        { label: 'Payload', text: pretty(d.payload) },
        ...claims.map((c) => ({
            label: c.name,
            text: c.date,
            detail: `${c.claim} · ${c.relative}`,
        })),
        ...(verdict
            ? [
                  {
                      label: 'Signature',
                      text: verdict.valid ? 'Verified' : 'Not verified',
                      detail: verdict.reason,
                  },
              ]
            : []),
        ...(warnings.length ? [{ label: 'Watch out', text: warnings.join('\n') }] : []),
        {
            label: 'Token',
            text: token.trim(),
            detail: 'Anyone with the token can read its header and payload.',
        },
    ];
    return {
        cards,
        text: cards.map((c) => `${c.label}\n${c.text}`).join('\n\n'),
        file: 'jwt.txt',
        summary: jwtStatus(d.payload),
    };
}

/** Coloured code in a labelled block: the token, its header and its payload. */
function CodeBlock({
    title,
    text,
    language,
}: {
    title: string;
    text: string;
    language: 'json' | 'jwt';
}) {
    return (
        <section className="border-b border-slate-200 dark:border-white/10">
            <h3 className="bg-slate-50 px-4 py-1.5 text-xs font-semibold text-slate-600 dark:bg-zinc-800 dark:text-slate-300">
                {title}
            </h3>
            <div className="sec-swap px-1">
                <CodeView text={text} language={language} wrap />
            </div>
        </section>
    );
}

function Pill({ tone, children }: { tone: 'good' | 'bad' | 'muted'; children: string }) {
    return (
        <span
            className={cn(
                'rounded-full px-2 py-0.5 text-xs font-medium',
                tone === 'good' &&
                    'bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-300',
                tone === 'bad' && 'bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300',
                tone === 'muted' &&
                    'bg-slate-100 text-slate-600 dark:bg-white/5 dark:text-slate-300',
            )}
        >
            {children}
        </span>
    );
}

/** The decoded token: signature verdict, header, payload, time claims and warnings (page and chat). */
function Decoded({ d, verdict }: { d: DecodedJwt | null; verdict?: Verdict | null }) {
    const claims = d ? timeClaims(d.payload) : [];
    const warnings = d ? jwtWarnings(d) : [];
    return (
        <div aria-live="polite" className="sec-cascade">
            {verdict && (
                <div
                    className={cn(
                        'flex items-start gap-2 border-b px-4 py-3 text-sm',
                        verdict.valid
                            ? 'border-brand-200 bg-brand-50 text-brand-800 dark:border-brand-500/20 dark:bg-brand-500/10 dark:text-brand-200'
                            : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/25 dark:bg-rose-500/10 dark:text-rose-200',
                    )}
                >
                    <HugeiconsIcon
                        icon={verdict.valid ? CheckmarkCircle02Icon : AlertCircleIcon}
                        size={16}
                        className="mt-0.5 shrink-0"
                    />
                    {verdict.reason}
                </div>
            )}
            {warnings.length > 0 && (
                <ul className="border-b border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-100">
                    {warnings.map((w) => (
                        <li key={w}>{w}</li>
                    ))}
                </ul>
            )}
            {d && <CodeBlock title="Header" text={pretty(d.header)} language="json" />}
            {d && <CodeBlock title="Payload" text={pretty(d.payload)} language="json" />}
            {claims.length > 0 && (
                <section>
                    <h3 className="bg-slate-50 px-4 py-1.5 text-xs font-semibold text-slate-600 dark:bg-zinc-800 dark:text-slate-300">
                        Times
                    </h3>
                    <ul className="divide-y divide-slate-200 dark:divide-white/10">
                        {claims.map((c) => (
                            <li
                                key={c.claim}
                                className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-sm"
                            >
                                <span className="w-24 font-medium">{c.name}</span>
                                <span className="font-mono">{c.date}</span>
                                <span className="text-slate-500 dark:text-slate-400">
                                    {c.claim} · {c.relative}
                                </span>
                            </li>
                        ))}
                    </ul>
                </section>
            )}
        </div>
    );
}

/** Decode: the token on the left (and the key to verify it), what it says on the right. */
function JwtDecode({ operation }: { operation: Operation }) {
    const [token, setToken] = useState(operation.initialInput?.trim() ?? '');
    const [key, setKey] = useState('');
    const [checked, setChecked] = useState<{
        token: string;
        key: string;
        verdict: Verdict | null;
        error: string;
    } | null>(null);

    const decoded = useMemo(() => {
        if (!token.trim()) return { d: null, error: '' };
        try {
            return { d: decodeJwt(token), error: '' };
        } catch (e) {
            return { d: null, error: (e as Error).message };
        }
    }, [token]);
    const { d, error } = decoded;
    const alg = String(d?.header.alg ?? '');

    // Verify as the key is typed (Web Crypto is quick); a stale answer never lands
    useEffect(() => {
        if (!d || !key.trim()) return;
        let live = true;
        const timer = window.setTimeout(() => {
            verifyJwt(token, key).then(
                (v) => live && setChecked({ token, key, verdict: v, error: '' }),
                (e: Error) => live && setChecked({ token, key, verdict: null, error: e.message }),
            );
        }, 150);
        return () => {
            live = false;
            window.clearTimeout(timer);
        };
    }, [d, key, token]);
    const current =
        checked && d && key.trim() && checked.token === token && checked.key === key
            ? checked
            : null;
    const verdict = current?.verdict ?? null;
    const keyError = current?.error ?? '';

    const { publish } = operation;
    useEffect(() => {
        publish(d ? decodedReport(token, d, verdict) : undefined);
    }, [d, publish, token, verdict]);

    const status = d && jwtStatus(d.payload);
    return (
        <SplitMode
            options={
                <>
                    <TaskSwitch task="jwt-decode" />
                    <SecretBox
                        label={isHmac(alg) ? 'Secret' : 'Public key'}
                        placeholder={
                            !d
                                ? 'Secret or public key, to verify the signature'
                                : isHmac(alg)
                                  ? 'The secret, to verify the signature'
                                  : 'PEM public key, JWK or JWKS, to verify the signature'
                        }
                        value={key}
                        onChange={setKey}
                        className="w-56 flex-none basis-auto"
                    />
                </>
            }
            status={
                <>
                    {d ? (
                        <StatusNote tone="ok">Valid structure</StatusNote>
                    ) : error ? (
                        <StatusNote tone="err">{error}</StatusNote>
                    ) : (
                        <StatusNote>Paste a token</StatusNote>
                    )}
                    {d && (
                        <span>
                            {verdict
                                ? verdict.valid
                                    ? 'Signature verified'
                                    : 'Signature not verified'
                                : 'Signature not checked · add a secret or key'}
                        </span>
                    )}
                    {d && <span>{alg || 'no alg'}</span>}
                    <StatusSpacer />
                    {token.trim() && <span>{utf8Size(token.trim())}</span>}
                </>
            }
        >
            <TextPane
                title="JWT"
                colour="jwt"
                wrap
                text={token}
                setText={setToken}
                placeholder="Paste a token: eyJhbGciOi…"
                footer={keyError && <FieldError message={keyError} className="px-3.5 py-2" />}
            />
            <Panel
                fill
                title={operation.result?.snapshot ? 'Saved token' : 'Decoded'}
                actions={
                    d && (
                        <>
                            {status === 'expired' ? (
                                <Pill tone="bad">Expired</Pill>
                            ) : status === 'not-yet-valid' ? (
                                <Pill tone="bad">Not valid yet</Pill>
                            ) : verdict ? (
                                <Pill tone={verdict.valid ? 'good' : 'bad'}>
                                    {verdict.valid ? 'Verified' : 'Not verified'}
                                </Pill>
                            ) : (
                                <Pill tone="muted">Not checked</Pill>
                            )}
                            <ResultActions
                                operation={operation}
                                copyLabel="payload"
                                filename="jwt.txt"
                            />
                        </>
                    )
                }
            >
                <Motion
                    motionKey={d ? `${d.signed}|${verdict?.valid}` : error ? 'error' : 'empty'}
                    className="flex min-h-0 flex-1 flex-col"
                >
                    {d ? (
                        <Decoded d={d} verdict={verdict} />
                    ) : error ? (
                        <div className="p-4">
                            <ToolError message={error} />
                        </div>
                    ) : (
                        <Empty task="jwt-decode" title="The decoded token will appear here">
                            Paste a JSON Web Token on the left. Add the secret or public key in the
                            bar above to check the signature. Nothing leaves your browser.
                        </Empty>
                    )}
                </Motion>
            </Panel>
        </SplitMode>
    );
}

const ALG_OPTIONS = JWT_ALGS.map((a) => ({ value: a, label: a }));
const EXPIRES = [
    { value: '0', label: 'Never' },
    { value: '900', label: '15 min' },
    { value: '3600', label: '1 hour' },
    { value: '86400', label: '1 day' },
    { value: '604800', label: '7 days' },
] as const;
type Expires = (typeof EXPIRES)[number]['value'];

/** What Save, Share and Email keep: the token and what it says, never the secret or private key. */
function signedReport(token: string, alg: JwtAlg): Report {
    const d = decodeJwt(token);
    const cards = [
        { label: 'Token', text: token, detail: `${alg} · ${token.length} characters` },
        { label: 'Header', text: pretty(d.header) },
        { label: 'Payload', text: pretty(d.payload) },
    ];
    return {
        cards,
        text: cards.map((c) => `${c.label}\n${c.text}`).join('\n\n'),
        file: 'token.jwt',
    };
}

/**
 * Sign: the payload on the left, with the algorithm and key in its header; the token on the right,
 * signed again as you type (Web Crypto is quick), so there is no Sign step.
 */
function JwtSign({ operation }: { operation: Operation }) {
    const [payload, setPayload] = useState('');
    // Open in tool (AI Workspace): the payload only, never the signing key
    useHandedInput(operation.initialInput, payload, setPayload);
    const [header, setHeader] = useState('');
    const [alg, setAlg] = usePreference<JwtAlg>('jwt.alg', 'HS256');
    const [expires, setExpires] = usePreference<Expires>('jwt.expires', '0');
    const [key, setKey] = useState('');
    const [made, setMade] = useState<{ inputs: string; token?: string; error?: string } | null>(
        null,
    );

    const problem = useMemo(() => {
        try {
            jsonObject(payload, 'payload');
            if (header.trim()) jsonObject(header, 'header');
            return '';
        } catch (e) {
            return (e as Error).message;
        }
    }, [header, payload]);
    const hasPayload = !!payload.trim();
    const signingField = isHmac(alg) ? 'Secret' : 'Private key';
    const ready = hasPayload && !problem && !!key.trim();
    const inputs = JSON.stringify([payload, header, alg, expires, key]);

    useEffect(() => {
        if (!ready) return;
        let live = true;
        const timer = window.setTimeout(() => {
            const now = Math.floor(Date.now() / 1000);
            const span = Number(expires);
            const claims = jsonObject(payload, 'payload');
            signJwt(
                header.trim() ? jsonObject(header, 'header') : {},
                span ? { ...claims, iat: now, exp: now + span } : claims,
                alg,
                key,
            ).then(
                (token) => live && setMade({ inputs, token }),
                (e: Error) => live && setMade({ inputs, error: e.message }),
            );
        }, 150);
        return () => {
            live = false;
            window.clearTimeout(timer);
        };
    }, [ready, inputs, payload, header, alg, expires, key]);

    const current = ready && made?.inputs === inputs ? made : null;
    const { publish } = operation;
    useEffect(() => {
        publish(current?.token ? signedReport(current.token, alg) : undefined);
    }, [current?.token, alg, publish]);

    const d = current?.token ? decodeJwt(current.token) : null;
    return (
        <SplitMode
            options={
                <>
                    <TaskSwitch task="jwt-sign" />
                    <BarSelect
                        label="Algorithm"
                        value={alg}
                        onChange={setAlg}
                        options={ALG_OPTIONS}
                    />
                    <BarSelect
                        label="Expires"
                        value={expires}
                        onChange={setExpires}
                        options={EXPIRES}
                    />
                </>
            }
            status={
                <>
                    {current?.token ? (
                        <StatusNote tone="ok">Signed with {alg}</StatusNote>
                    ) : (hasPayload && problem) || current?.error ? (
                        <StatusNote tone="err">{problem || current?.error}</StatusNote>
                    ) : (
                        <StatusNote>
                            {hasPayload
                                ? `Add the ${signingField.toLowerCase()}`
                                : 'Write a payload'}
                        </StatusNote>
                    )}
                    <StatusSpacer />
                    {current?.token && <span>{utf8Size(current.token)}</span>}
                </>
            }
        >
            <TextPane
                title="Payload"
                text={payload}
                setText={setPayload}
                placeholder='{ "sub": "1234567890" }'
                colour="json"
                settings={
                    hasPayload && (
                        <>
                            <SecretBox
                                label={signingField}
                                placeholder={
                                    isHmac(alg)
                                        ? 'The secret to sign with'
                                        : 'PEM private key or private JWK'
                                }
                                value={key}
                                onChange={setKey}
                                className="w-44 flex-none basis-auto sm:w-56"
                            />
                        </>
                    )
                }
                footer={
                    hasPayload && (
                        <div className="grid gap-1 px-3 py-2">
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                                <label className="flex min-w-0 flex-[1_1_15rem] items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                                    <span className="shrink-0">Extra header</span>
                                    <input
                                        value={header}
                                        onChange={(e) => setHeader(e.target.value)}
                                        placeholder='{ "kid": "key-1" } (optional)'
                                        spellCheck={false}
                                        className="h-8 min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs text-slate-800 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30 focus:outline-none dark:border-white/10 dark:bg-zinc-900 dark:text-slate-100"
                                    />
                                </label>
                            </div>
                            <FieldError message={problem} />
                        </div>
                    )
                }
            />
            <Panel
                fill
                title={operation.result?.snapshot ? 'Saved token' : 'Token'}
                actions={
                    current?.token && (
                        <ResultActions
                            operation={operation}
                            copyLabel="token"
                            filename="token.jwt"
                        />
                    )
                }
            >
                <Motion
                    motionKey={current?.error ? 'error' : d ? 'token' : ready ? 'signing' : 'empty'}
                    className="flex min-h-0 flex-1 flex-col"
                >
                    {current?.error ? (
                        <div className="p-4">
                            <ToolError message={current.error} />
                        </div>
                    ) : d && current?.token ? (
                        <div aria-live="polite" className="sec-cascade">
                            <CodeBlock title="Token" text={current.token} language="jwt" />
                            <CodeBlock title="Header" text={pretty(d.header)} language="json" />
                            <CodeBlock title="Payload" text={pretty(d.payload)} language="json" />
                        </div>
                    ) : ready ? (
                        <WorkSkeleton kind="report" label="Signing the token" />
                    ) : (
                        <Empty
                            task="jwt-sign"
                            title={
                                !hasPayload
                                    ? 'Add a JSON payload'
                                    : problem
                                      ? 'Check the JSON'
                                      : `Enter the ${signingField.toLowerCase()}`
                            }
                        >
                            {!hasPayload
                                ? 'Type or paste a JSON object in Payload.'
                                : problem
                                  ? 'Fix the issue shown below the payload editor to continue.'
                                  : `Fill in ${signingField} above the payload to sign the token automatically.`}
                        </Empty>
                    )}
                </Motion>
            </Panel>
        </SplitMode>
    );
}

export default function JwtTool({ task, operation }: { task: TaskId; operation: Operation }) {
    return task === 'jwt-sign' ? (
        <JwtSign operation={operation} />
    ) : (
        <JwtDecode operation={operation} />
    );
}

type DecodeData = Pick<DecodedJwt, 'header' | 'payload' | 'signature'> & { status: string };
type VerifyData = Verdict & { status: string };

/** Chat: what the decode endpoint read, or the verify endpoint's verdict on the token it was given. */
export function JwtChatView({ data, input }: ChatViewProps<DecodeData | VerifyData>) {
    const verdict = 'reason' in data ? data : null;
    let d: DecodedJwt | null = 'header' in data ? { ...data, signed: '' } : null;
    try {
        d ??= input ? decodeJwt(input) : null;
    } catch {
        // The verdict alone still says what matters
    }
    return (
        <ChatFrame>
            <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 px-4 py-2 dark:border-white/10">
                {data.status === 'expired' ? (
                    <Pill tone="bad">Expired</Pill>
                ) : data.status === 'not-yet-valid' ? (
                    <Pill tone="bad">Not valid yet</Pill>
                ) : verdict ? (
                    <Pill tone={verdict.valid ? 'good' : 'bad'}>
                        {verdict.valid ? 'Verified' : 'Not verified'}
                    </Pill>
                ) : (
                    <Pill tone="muted">Not checked</Pill>
                )}
                {d && (
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                        {String(d.header.alg ?? 'no alg')}
                    </span>
                )}
            </div>
            <Decoded d={d} verdict={verdict} />
        </ChatFrame>
    );
}

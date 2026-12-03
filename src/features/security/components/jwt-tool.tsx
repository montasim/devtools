import {
    AlertCircleIcon,
    CheckmarkCircle02Icon,
    Clock01Icon,
    PencilEdit02Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useEffect, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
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
import { ResultActions, ToolError } from './security-results';
import type { Operation, Report } from './security-workspace';
import { Empty, Motion, Panel, reportKey, SecretBox, SPLIT, TextPane } from './security-ui';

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

/** Pretty JSON in a labelled block, for the header and payload. */
function JsonBlock({ title, value }: { title: string; value: unknown }) {
    return (
        <section className="border-b border-slate-200 dark:border-white/10">
            <h3 className="bg-slate-50 px-4 py-1.5 text-xs font-semibold text-slate-600 dark:bg-zinc-800 dark:text-slate-300">
                {title}
            </h3>
            <pre className="sec-swap overflow-x-auto p-4 font-mono text-sm leading-relaxed break-all whitespace-pre-wrap text-slate-800 dark:text-slate-100">
                {pretty(value)}
            </pre>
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

/** The decoded token: signature verdict, header, payload, time claims and warnings. */
function Decoded({ d, verdict }: { d: DecodedJwt; verdict?: Verdict | null }) {
    const claims = timeClaims(d.payload);
    const warnings = jwtWarnings(d);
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
            <JsonBlock title="Header" value={d.header} />
            <JsonBlock title="Payload" value={d.payload} />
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
    const [token, setToken] = useState('');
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
        <div data-enter-group className={SPLIT}>
            <TextPane
                title="JWT"
                text={token}
                setText={setToken}
                placeholder="Paste a token: eyJhbGciOi…"
                meta={d ? `${alg || 'no alg'} · ${token.trim().length} characters` : undefined}
                footer={
                    <div className="grid gap-1 px-3 py-2">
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
                            className="sm:max-w-none"
                        />
                        <FieldError message={keyError} />
                    </div>
                }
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
                            Paste a JSON Web Token on the left. Add the secret or public key under
                            it to check the signature. Nothing leaves your browser.
                        </Empty>
                    )}
                </Motion>
            </Panel>
        </div>
    );
}

const ALG_OPTIONS = JWT_ALGS.map((a) => ({ value: a, label: a }));
const START_PAYLOAD = '{\n  "sub": "1234567890",\n  "name": "Ada Lovelace"\n}';

/** Sign: the payload (and header fields) on the left with the algorithm and key; the token on the right. */
function JwtSign({ operation }: { operation: Operation }) {
    const [payload, setPayload] = useState(START_PAYLOAD);
    const [header, setHeader] = useState('');
    const [alg, setAlg] = usePreference<JwtAlg>('jwt.alg', 'HS256');
    const [key, setKey] = useState('');
    const { clear, run, result, error } = operation;

    const problem = useMemo(() => {
        try {
            jsonObject(payload, 'payload');
            if (header.trim()) jsonObject(header, 'header');
            return '';
        } catch (e) {
            return (e as Error).message;
        }
    }, [header, payload]);

    const edit =
        <T,>(set: (v: T) => void) =>
        (v: T) => {
            clear();
            set(v);
        };
    // Adds iat (now) and exp (now + span) to the payload, keeping the rest
    const stamp = (seconds: number) => {
        try {
            const now = Math.floor(Date.now() / 1000);
            edit(setPayload)(
                pretty({ ...jsonObject(payload, 'payload'), iat: now, exp: now + seconds }),
            );
        } catch {
            /* the payload's error already shows */
        }
    };
    const sign = () =>
        run(async () => {
            const token = await signJwt(
                header.trim() ? jsonObject(header, 'header') : {},
                jsonObject(payload, 'payload'),
                alg,
                key,
            );
            const d = decodeJwt(token);
            // The token only: the secret or private key is never part of a save, share or email
            return {
                cards: [
                    { label: 'Token', text: token, detail: `${alg} · ${token.length} characters` },
                    { label: 'Header', text: pretty(d.header) },
                    { label: 'Payload', text: pretty(d.payload) },
                ],
                text: token,
                file: 'token.jwt',
            };
        });

    const ready = !problem && !!key.trim();
    return (
        <div data-enter-group className={SPLIT}>
            <TextPane
                title="Payload"
                text={payload}
                setText={edit(setPayload)}
                placeholder='{ "sub": "1234567890" }'
                colour="json"
                action={
                    <Button
                        variant="primary"
                        size="sm"
                        className={cn('px-3', ready && 'btn-accent')}
                        disabled={!ready || operation.busy}
                        title={
                            problem || (!key.trim() ? 'Enter the secret or private key' : undefined)
                        }
                        onClick={sign}
                    >
                        <HugeiconsIcon
                            icon={PencilEdit02Icon}
                            size={14}
                            className="nudge nudge-tilt"
                        />
                        Sign
                    </Button>
                }
                footer={
                    <div className="grid gap-2 px-3 py-2">
                        <div className="flex flex-wrap items-center gap-2">
                            <BarSelect
                                label="Algorithm"
                                value={alg}
                                onChange={edit(setAlg)}
                                options={ALG_OPTIONS}
                            />
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => stamp(3600)}
                                title="Set iat to now and exp to 1 hour from now"
                            >
                                <HugeiconsIcon icon={Clock01Icon} size={14} />
                                Expires in 1 h
                            </Button>
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => stamp(86_400)}
                                title="Set iat to now and exp to 1 day from now"
                            >
                                <HugeiconsIcon icon={Clock01Icon} size={14} />1 day
                            </Button>
                        </div>
                        <label className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                            <span className="w-20 shrink-0">Extra header</span>
                            <input
                                value={header}
                                onChange={(e) => edit(setHeader)(e.target.value)}
                                placeholder='{ "kid": "key-1" } (optional)'
                                spellCheck={false}
                                className="h-8 min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs text-slate-800 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30 focus:outline-none dark:border-white/10 dark:bg-zinc-900 dark:text-slate-100"
                            />
                        </label>
                        <SecretBox
                            label={isHmac(alg) ? 'Secret' : 'Private key'}
                            placeholder={
                                isHmac(alg)
                                    ? 'The secret to sign with'
                                    : 'PEM private key (BEGIN PRIVATE KEY) or private JWK'
                            }
                            value={key}
                            onChange={edit(setKey)}
                            className="sm:max-w-none"
                        />
                        <FieldError message={problem} />
                    </div>
                }
            />
            <Panel
                fill
                title={result?.snapshot ? 'Saved token' : 'Token'}
                actions={
                    result && (
                        <ResultActions
                            operation={operation}
                            copyLabel="token"
                            filename="token.jwt"
                        />
                    )
                }
            >
                <Motion
                    motionKey={error ? 'error' : reportKey(result)}
                    className="flex min-h-0 flex-1 flex-col"
                >
                    {error ? (
                        <div className="p-4">
                            <ToolError message={error} />
                        </div>
                    ) : result ? (
                        <div aria-live="polite" className="sec-cascade">
                            <pre className="sec-swap border-b border-slate-200 p-4 font-mono text-sm break-all whitespace-pre-wrap dark:border-white/10">
                                {result.cards[0]?.text}
                            </pre>
                            {result.cards.slice(1).map((c) => (
                                <section
                                    key={c.label}
                                    className="border-b border-slate-200 dark:border-white/10"
                                >
                                    <h3 className="bg-slate-50 px-4 py-1.5 text-xs font-semibold text-slate-600 dark:bg-zinc-800 dark:text-slate-300">
                                        {c.label}
                                    </h3>
                                    <pre className="p-4 font-mono text-sm break-all whitespace-pre-wrap">
                                        {c.text}
                                    </pre>
                                </section>
                            ))}
                        </div>
                    ) : (
                        <Empty task="jwt-sign" title="The signed token will appear here">
                            Write the payload, pick the algorithm, enter the secret (or a private
                            key for RS, PS and ES), then Sign. The key never leaves your browser.
                        </Empty>
                    )}
                </Motion>
            </Panel>
        </div>
    );
}

export default function JwtTool({ task, operation }: { task: TaskId; operation: Operation }) {
    return task === 'jwt-sign' ? (
        <JwtSign operation={operation} />
    ) : (
        <JwtDecode operation={operation} />
    );
}

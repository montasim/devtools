import { RefreshIcon, UserIcon, Building03Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import QRCode from 'qrcode';
import { useEffect, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { useHandedInput } from '@/features/library/paste-input';
import { CopyChip } from '@/features/json/components/result/cards-view';
import { PaneDivider } from '@/features/json/components/editor-panel';
import type { TaskId } from '@/features/json/tasks/registry';
import { FieldError, TextBox } from '@/features/utilities/components/kit';
import { usePreference } from '@/features/utilities/preferences';

import { takeSecret } from '../handoff';
import {
    groupSecret,
    newSecret,
    otpauthUri,
    secretError,
    TOTP_ALGS,
    TOTP_DIGITS,
    TOTP_PERIODS,
    totpCodes,
    type TotpAlg,
    type TotpCodes,
} from '../totp';
import { ResultActions } from './security-results';
import type { Operation } from './security-workspace';
import { Bar, BarSelect, Card, Empty, Motion, SecretBox } from './security-ui';

const DIGITS = TOTP_DIGITS.map((d) => ({ value: String(d) as '6' | '8', label: `${d} digits` }));
const PERIODS = TOTP_PERIODS.map((p) => ({ value: String(p) as '30' | '60', label: `${p} s` }));

/** The shared settings: digits, period and algorithm, the same on both pages. */
function useSettings() {
    const [digits, setDigits] = usePreference<'6' | '8'>('totp.digits', '6');
    const [period, setPeriod] = usePreference<'30' | '60'>('totp.period', '30');
    const [algorithm, setAlgorithm] = usePreference<TotpAlg>('totp.alg', 'SHA1');
    const options = useMemo(
        () => ({ digits: Number(digits), period: Number(period), algorithm }),
        [algorithm, digits, period],
    );
    const selects = (
        <>
            <BarSelect label="Digits" value={digits} onChange={setDigits} options={DIGITS} />
            <BarSelect label="Every" value={period} onChange={setPeriod} options={PERIODS} />
            <BarSelect
                label="Algorithm"
                value={algorithm}
                onChange={setAlgorithm}
                options={TOTP_ALGS}
            />
        </>
    );
    return { options, selects };
}

/** A whole-second clock that ticks while the page is open. */
function useNow() {
    const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
    useEffect(() => {
        const id = window.setInterval(() => setNow(Math.floor(Date.now() / 1000)), 250);
        return () => window.clearInterval(id);
    }, []);
    return now;
}

const spaced = (code: string) => code.replace(/(\d{3,4})(?=\d{3,4}$)/, '$1 ');

/** The countdown around the code: a ring that empties as the period runs out. */
function Ring({ remaining, period }: { remaining: number; period: number }) {
    const r = 15;
    const c = 2 * Math.PI * r;
    return (
        <svg viewBox="0 0 36 36" className="size-12 -rotate-90" aria-hidden>
            <circle
                cx="18"
                cy="18"
                r={r}
                fill="none"
                strokeWidth="3"
                className="stroke-slate-200 dark:stroke-white/10"
            />
            <circle
                cx="18"
                cy="18"
                r={r}
                fill="none"
                strokeWidth="3"
                strokeLinecap="round"
                strokeDasharray={c}
                strokeDashoffset={c * (1 - remaining / period)}
                className={remaining <= 5 ? 'stroke-rose-500' : 'stroke-brand-500'}
                style={{ transition: 'stroke-dashoffset 0.25s linear' }}
            />
        </svg>
    );
}

/** Code: the secret in the bar, the live code with its countdown below. Never saved. */
function TotpCode({ operation }: { operation: Operation }) {
    // A secret read from a QR code arrives here once (never through the address or storage)
    const [secret, setSecret] = useState(takeSecret);
    // Open in tool (AI Workspace) hands the secret over in memory, as the QR reader does
    useHandedInput(operation.initialInput, secret, setSecret);
    const { options, selects } = useSettings();
    const now = useNow();
    const [got, setCodes] = useState<TotpCodes | null>(null);
    const error = secretError(secret);
    const counter = Math.floor(now / options.period);

    useEffect(() => {
        if (!secret.trim() || error) return;
        let live = true;
        void totpCodes(secret, counter * options.period, options).then((c) => live && setCodes(c));
        return () => {
            live = false;
        };
    }, [counter, error, options, secret]);
    const codes = secret.trim() && !error ? got : null;
    const remaining = options.period - (now % options.period);

    // The tool keeps nothing: a saved secret would be a working second factor
    const { publish } = operation;
    useEffect(() => publish(undefined), [publish]);

    return (
        <Card label="TOTP code">
            <Bar className="gap-x-3">
                <div className="flex min-w-0 flex-1 basis-full flex-col gap-1 sm:max-w-md sm:basis-auto">
                    <SecretBox
                        label="Secret"
                        placeholder="Base32 secret, like JBSW Y3DP EHPK 3PXP"
                        value={secret}
                        onChange={setSecret}
                        className="w-full sm:max-w-none"
                    />
                    <FieldError message={error} />
                </div>
                {selects}
            </Bar>
            <Motion
                motionKey={codes ? 'codes' : 'empty'}
                className="ws-scroll min-h-0 flex-1 overflow-y-auto"
            >
                {codes ? (
                    <div className="grid place-items-center gap-6 p-8">
                        <div className="flex items-center gap-4">
                            <p
                                key={codes.code}
                                aria-live="polite"
                                className="sec-swap font-mono text-5xl font-semibold tracking-wider text-slate-900 tabular-nums dark:text-white"
                            >
                                {spaced(codes.code)}
                            </p>
                            <CopyChip text={codes.code} what="code" iconOnly />
                        </div>
                        <div className="flex items-center gap-3 text-sm text-slate-500 dark:text-slate-400">
                            <Ring remaining={remaining} period={options.period} />
                            <span className="tabular-nums">Changes in {remaining} s</span>
                        </div>
                        <dl className="grid grid-cols-2 gap-x-10 gap-y-1 text-center text-sm">
                            <dt className="text-slate-500 dark:text-slate-400">Previous</dt>
                            <dt className="text-slate-500 dark:text-slate-400">Next</dt>
                            <dd className="font-mono tabular-nums">{spaced(codes.previous)}</dd>
                            <dd className="font-mono tabular-nums">{spaced(codes.next)}</dd>
                        </dl>
                    </div>
                ) : (
                    <Empty task="totp-code" title="The code will appear here">
                        Paste the base32 secret from a 2FA setup (the text under its QR code). The
                        code is worked out in your browser and is never saved or shared.
                    </Empty>
                )}
            </Motion>
        </Card>
    );
}

/** Setup: a new secret with its otpauth:// address and QR code, for an authenticator app. */
function TotpSetup({ operation }: { operation: Operation }) {
    const [issuer, setIssuer] = useState('');
    const [account, setAccount] = useState('');
    const [secret, setSecret] = useState(() => newSecret());
    const { options, selects } = useSettings();
    const uri = otpauthUri({
        ...options,
        secret,
        issuer: issuer.trim(),
        account: account.trim() || 'user',
    });
    const [svg, setSvg] = useState('');

    useEffect(() => {
        let live = true;
        void QRCode.toString(uri, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' }).then(
            (s) => live && setSvg(s),
        );
        return () => {
            live = false;
        };
    }, [uri]);

    // Save and Share keep the issuer, account and settings; the secret and its address never
    const { publish } = operation;
    useEffect(() => {
        const settings = `${options.digits} digits · every ${options.period} s · ${options.algorithm}`;
        const cards = [
            { label: 'Issuer', text: issuer.trim() || '(none)' },
            { label: 'Account', text: account.trim() || 'user' },
            { label: 'Settings', text: settings },
        ];
        publish({
            cards,
            text: cards.map((c) => `${c.label}: ${c.text}`).join('\n'),
            title: `2FA setup${issuer.trim() ? ` · ${issuer.trim()}` : ''}`,
        });
    }, [account, issuer, options, publish]);

    return (
        <Card label="TOTP setup">
            <Bar
                className="gap-x-3"
                actions={
                    <>
                        <ResultActions operation={operation} filename="2fa-setup.txt" />
                        <PaneDivider />
                        <Button
                            variant="primary"
                            size="sm"
                            className="px-3"
                            onClick={() => setSecret(newSecret())}
                        >
                            <HugeiconsIcon
                                key={secret}
                                icon={RefreshIcon}
                                size={14}
                                className="sec-turn"
                            />
                            New secret
                        </Button>
                    </>
                }
            >
                <TextBox
                    label="Issuer"
                    icon={Building03Icon}
                    value={issuer}
                    onChange={setIssuer}
                    placeholder="Issuer, like Acme"
                    className="sm:max-w-44"
                />
                <TextBox
                    label="Account"
                    icon={UserIcon}
                    value={account}
                    onChange={setAccount}
                    placeholder="Account, like ada@example.com"
                    className="sm:max-w-60"
                />
                {selects}
            </Bar>
            <div className="ws-scroll grid min-h-0 flex-1 content-start gap-6 overflow-y-auto p-6 md:grid-cols-[auto_1fr]">
                <div
                    role="img"
                    aria-label="QR code for an authenticator app"
                    className="mx-auto size-56 rounded-xl border border-slate-200 bg-white p-2 dark:border-white/10 [&_svg]:size-full"
                    // The SVG comes from the qrcode package, made from our own text
                    dangerouslySetInnerHTML={{ __html: svg }}
                />
                <dl className="grid content-start gap-4 text-sm">
                    <div>
                        <dt className="mb-1 font-medium">Secret</dt>
                        <dd className="flex items-center gap-2">
                            <code key={secret} className="sec-swap font-mono break-all">
                                {groupSecret(secret)}
                            </code>
                            <CopyChip text={secret} what="secret" iconOnly />
                        </dd>
                    </div>
                    <div>
                        <dt className="mb-1 font-medium">Address</dt>
                        <dd className="flex items-center gap-2">
                            <code className="font-mono text-xs break-all text-slate-600 dark:text-slate-300">
                                {uri}
                            </code>
                            <CopyChip text={uri} what="address" iconOnly />
                        </dd>
                    </div>
                    <p className="text-slate-500 dark:text-slate-400">
                        Scan the code with an authenticator app, or type the secret into it. The
                        secret is made in your browser and is never saved or shared: store it where
                        your server keeps its secrets.
                    </p>
                </dl>
            </div>
        </Card>
    );
}

export default function TotpTool({ task, operation }: { task: TaskId; operation: Operation }) {
    return task === 'totp-setup' ? (
        <TotpSetup operation={operation} />
    ) : (
        <TotpCode operation={operation} />
    );
}

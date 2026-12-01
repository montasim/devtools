import { Key01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useState } from 'react';
import {
    generateRsaKeyPair,
    RSA_KEY_SIZES,
    type KeyFormat,
    type RsaKeyPair,
    type RsaKeySize,
} from '@legacy/rsa-key/utils/rsa-operations';
import { Button } from '@/components/ui/button';
import { PaneDivider } from '@/features/json/components/editor-panel';
import { CopyChip } from '@/features/json/components/result/cards-view';
import { ResultActions, ToolError } from './security-results';
import type { Operation, Report } from './security-workspace';
import {
    Bar,
    BarSelect,
    Card,
    DownloadAction,
    Empty,
    Motion,
    muted,
    reportKey,
} from './security-ui';
import { WorkSkeleton } from './skeletons';

function rsaReport(keys: RsaKeyPair, format: KeyFormat, timeMs: number): Report {
    const pem = format === 'pem';
    const publicKey = pem ? keys.publicKeyPem : keys.publicKeyDerBase64;
    const privateKey = pem ? keys.privateKeyPem : keys.privateKeyDerBase64;
    const extension = pem ? 'pem' : 'txt';
    const fingerprint = keys.fingerprint;
    return {
        summary: `${keys.keySize}-bit · made in ${timeMs} ms`,
        text: `${publicKey}\n\n${privateKey}`,
        shareText: publicKey,
        file: `rsa-key-pair.${extension}`,
        cards: [
            {
                label: 'Public key',
                text: publicKey,
                detail: 'SPKI',
                file: `rsa-public.${extension}`,
            },
            {
                label: 'Private key',
                text: privateKey,
                detail: 'PKCS#8 · keep it secret',
                file: `rsa-private.${extension}`,
            },
            { label: 'Public key fingerprint', text: fingerprint, detail: 'SHA-256' },
        ],
    };
}

/** RSA key pair: size and format in the card's bar, public | private side by side below. */
export default function RsaTool({ operation }: { operation: Operation }) {
    const [size, setSize] = useState('2048');
    const [format, setFormat] = useState<KeyFormat>('pem');
    const [keys, setKeys] = useState<{ pair: RsaKeyPair; timeMs: number }>();
    const { result, error, busy } = operation;
    const generate = () =>
        operation.run(async () => {
            const start = performance.now();
            const pair = await generateRsaKeyPair(Number(size) as RsaKeySize);
            const timeMs = Math.round(performance.now() - start);
            setKeys({ pair, timeMs });
            return rsaReport(pair, format, timeMs);
        });
    const [publicKey, privateKey, fingerprint] = result && !result.snapshot ? result.cards : [];
    return (
        <Card label="RSA key pair generator">
            <Bar
                className="gap-x-4"
                actions={
                    <>
                        {result && (
                            <>
                                <ResultActions
                                    operation={operation}
                                    filename="rsa-key-pair.txt"
                                    copyLabel="key pair"
                                />
                                <Button
                                    variant="primary"
                                    size="sm"
                                    className="px-3"
                                    onClick={() => {
                                        setKeys(undefined);
                                        operation.clear();
                                    }}
                                >
                                    Clear
                                </Button>
                                <PaneDivider />
                            </>
                        )}
                        <Button variant="primary" size="sm" disabled={busy} onClick={generate}>
                            <HugeiconsIcon
                                icon={Key01Icon}
                                size={14}
                                className="nudge nudge-tilt"
                            />
                            {busy ? 'Generating…' : result ? 'New key pair' : 'Generate key pair'}
                        </Button>
                    </>
                }
            >
                <BarSelect
                    label="Key size"
                    value={size}
                    onChange={setSize}
                    disabled={busy}
                    options={RSA_KEY_SIZES.map((item) => ({
                        value: String(item.value),
                        label: item.label,
                    }))}
                />
                <BarSelect
                    label="Format"
                    value={format}
                    disabled={busy}
                    onChange={(value) => {
                        setFormat(value);
                        if (keys && result)
                            operation.run(() => rsaReport(keys.pair, value, keys.timeMs));
                    }}
                    options={[
                        { value: 'pem', label: 'PEM' },
                        { value: 'der-base64', label: 'DER (Base64)' },
                    ]}
                />
                {result?.summary && (
                    <span className="text-xs text-slate-500">{result.summary}</span>
                )}
            </Bar>
            <Motion
                motionKey={busy ? 'busy' : error ? 'error' : reportKey(result)}
                className="flex min-h-0 flex-1 flex-col"
            >
                {busy ? (
                    <WorkSkeleton
                        kind="keys"
                        label={`Generating a ${size}-bit key pair… larger keys take a few seconds.`}
                    />
                ) : error ? (
                    <div className="p-4">
                        <ToolError message={error} />
                    </div>
                ) : result?.snapshot ? (
                    <KeyBlock label="Saved public key" text={result.text ?? ''} />
                ) : publicKey && privateKey ? (
                    <div aria-live="polite" className="flex min-h-0 flex-1 flex-col">
                        <div className="grid min-h-0 flex-1 lg:grid-cols-2 lg:divide-x lg:divide-slate-200 dark:lg:divide-white/10">
                            <KeyBlock {...publicKey} />
                            <KeyBlock {...privateKey} />
                        </div>
                        {fingerprint && (
                            <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 border-t border-slate-200 px-4 py-2.5 text-xs dark:border-white/10">
                                <span className="text-slate-500 dark:text-slate-400">
                                    {fingerprint.label} · {fingerprint.detail}
                                </span>
                                <code className="min-w-0 flex-1 font-mono break-all text-slate-800 dark:text-slate-100">
                                    {fingerprint.text}
                                </code>
                                <CopyChip text={fingerprint.text} what="fingerprint" iconOnly />
                            </div>
                        )}
                    </div>
                ) : (
                    <Empty
                        task="rsa-generate"
                        title="Your key pair will appear here"
                        onSample={generate}
                    >
                        Pick a key size and format, then Generate key pair. Keys are made in your
                        browser and never uploaded.
                    </Empty>
                )}
            </Motion>
        </Card>
    );
}

/** One key: its name, Copy and Download, then the key text filling the rest of the column. */
function KeyBlock({
    label,
    detail,
    text,
    file,
}: {
    label: string;
    detail?: string;
    text: string;
    file?: string;
}) {
    return (
        <section className="flex min-h-64 min-w-0 flex-col border-b border-slate-200 last:border-b-0 lg:border-b-0 dark:border-white/10">
            <header className="flex shrink-0 flex-wrap items-center gap-2 px-4 pt-3 pb-1">
                <h3 className="text-sm font-medium">{label}</h3>
                {detail && <span className={`text-xs ${muted}`}>{detail}</span>}
                <div className="ml-auto flex items-center gap-2">
                    <CopyChip text={text} what={label.toLowerCase()} />
                    {file && <DownloadAction text={text} file={file} />}
                </div>
            </header>
            <pre className="ws-scroll min-h-0 flex-1 overflow-auto px-4 pt-1 pb-3 font-mono text-xs leading-relaxed break-all whitespace-pre-wrap text-slate-800 dark:text-slate-100">
                {text}
            </pre>
        </section>
    );
}

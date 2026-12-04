import { Key01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { PaneDivider } from '@/features/json/components/editor-panel';
import { CopyChip } from '@/features/json/components/result/cards-view';
import { usePreference } from '@/features/utilities/preferences';

import {
    generateSshKey,
    openSshPrivate,
    pkcs8Pem,
    publicLine,
    SSH_TYPES,
    type SshKey,
    type SshType,
    typeLabel,
} from '../ssh';
import { KeyBlock } from './rsa-tool';
import { ResultActions, ToolError } from './security-results';
import type { Operation, Report } from './security-workspace';
import { Bar, BarSelect, Card, Empty, Motion, reportKey } from './security-ui';
import { WorkSkeleton } from './skeletons';

type PrivateFormat = 'openssh' | 'pkcs8';
const PRIVATE_FORMATS = [
    { value: 'openssh', label: 'OpenSSH' },
    { value: 'pkcs8', label: 'PKCS#8 PEM' },
] as const;

const fileName = (t: SshType) => (t === 'ed25519' ? 'id_ed25519' : 'id_rsa');

/** Save, Share and Recent keep the public key and fingerprint (shareText), never the private key. */
function sshReport(k: SshKey, comment: string, format: PrivateFormat): Report {
    const pub = publicLine(k, comment);
    const priv = format === 'openssh' ? openSshPrivate(k, comment) : pkcs8Pem(k);
    const name = fileName(k.type);
    return {
        summary: typeLabel(k.type),
        text: `${pub}\n\n${priv}`,
        shareText: `${pub}\n\n${k.fingerprint}`,
        file: `${name}.txt`,
        cards: [
            { label: 'Public key', text: pub, detail: 'OpenSSH', file: `${name}.pub` },
            {
                label: 'Private key',
                text: priv,
                detail: `${format === 'openssh' ? 'OpenSSH' : 'PKCS#8'} · keep it secret`,
                file: format === 'openssh' ? name : `${name}.pem`,
            },
            { label: 'Fingerprint', text: k.fingerprint, detail: 'SHA256, as ssh-keygen -l' },
        ],
    };
}

/** SSH key pair: type, comment and private key format in the bar; public | private below. */
export default function SshTool({ operation }: { operation: Operation }) {
    const [type, setType] = usePreference<SshType>('ssh.type', 'ed25519');
    const [format, setFormat] = usePreference<PrivateFormat>('ssh.format', 'openssh');
    const [comment, setComment] = useState('');
    const [key, setKey] = useState<SshKey>();
    const { result, error, busy } = operation;
    const generate = () =>
        operation.run(async () => {
            const k = await generateSshKey(type);
            setKey(k);
            return sshReport(k, comment, format);
        });
    // The comment and format only change how the same key is written: no new key, no Recent entry
    const rewrite = (c: string, f: PrivateFormat) => {
        if (key && result && !result.snapshot) operation.publish(sshReport(key, c, f));
    };
    const [publicKey, privateKey, fingerprint] = result && !result.snapshot ? result.cards : [];
    return (
        <Card label="SSH key pair generator">
            <Bar
                className="gap-x-4"
                actions={
                    <>
                        {result && (
                            <>
                                <ResultActions
                                    operation={operation}
                                    filename="ssh-key-pair.txt"
                                    copyLabel="key pair"
                                />
                                <Button
                                    variant="primary"
                                    size="sm"
                                    className="px-3"
                                    onClick={() => {
                                        setKey(undefined);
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
                    label="Type"
                    value={type}
                    onChange={setType}
                    disabled={busy}
                    options={SSH_TYPES}
                />
                <label className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="shrink-0">Comment</span>
                    <input
                        value={comment}
                        onChange={(e) => {
                            setComment(e.target.value);
                            rewrite(e.target.value, format);
                        }}
                        placeholder="you@laptop"
                        spellCheck={false}
                        autoCapitalize="none"
                        className="h-8 w-40 rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs text-slate-800 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30 focus:outline-none dark:border-white/10 dark:bg-zinc-900 dark:text-slate-100"
                    />
                </label>
                <BarSelect
                    label="Private key"
                    value={format}
                    disabled={busy}
                    onChange={(f) => {
                        setFormat(f);
                        rewrite(comment, f);
                    }}
                    options={PRIVATE_FORMATS}
                />
            </Bar>
            <Motion
                motionKey={busy ? 'busy' : error ? 'error' : reportKey(result)}
                className="flex min-h-0 flex-1 flex-col"
            >
                {busy ? (
                    <WorkSkeleton
                        kind="keys"
                        label={
                            type === 'ed25519'
                                ? 'Generating an Ed25519 key pair…'
                                : 'Generating an RSA key pair… larger keys take a few seconds.'
                        }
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
                    <Empty task="ssh-generate" title="Your SSH key pair will appear here">
                        Pick the type, add a comment if you like, then Generate key pair. Keys are
                        made in your browser and never uploaded.
                    </Empty>
                )}
            </Motion>
        </Card>
    );
}

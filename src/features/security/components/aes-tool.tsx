import { useEffect, useMemo, useState } from 'react';

import { CopyChip } from '@/features/json/components/result/cards-view';
import { useHandedInput } from '@/features/library/paste-input';
import { CodeView } from '@/features/json/components/result/code-view';
import type { TaskId } from '@/features/json/tasks/registry';
import { usePreference } from '@/features/utilities/preferences';

import { AES_FORMAT_NAMES, type AesFormat, decryptText, encryptText, inspectCipher } from '../aes';
import { WorkSkeleton } from './skeletons';
import { ResultActions, ToolError } from './security-results';
import type { Operation, Report } from './security-workspace';
import { BarSelect, Empty, Motion, Panel, SecretBox, SPLIT, TextPane } from './security-ui';

const CIPHERS = [
    { value: 'gcm', label: 'AES-GCM (recommended)' },
    { value: 'cbc', label: 'AES-CBC' },
    { value: 'ctr', label: 'AES-CTR' },
    { value: 'openssl', label: 'OpenSSL (AES-256-CBC)' },
] as const satisfies readonly { value: AesFormat; label: string }[];
const USES = [
    { value: 'password', label: 'Password' },
    { value: 'key', label: 'Key (hex or base64)' },
] as const;
type Use = (typeof USES)[number]['value'];

export const OPENSSL_DECRYPT = 'openssl enc -d -aes-256-cbc -pbkdf2 -a -in encrypted.txt';

/** Work that follows what you type: the last result stays in view while the next is worked out. */
function useLive<T>(inputs: string, ready: boolean, work: () => Promise<T>) {
    const [got, setGot] = useState<{ inputs: string; value?: T; error?: string } | null>(null);
    useEffect(() => {
        if (!ready) return;
        let live = true;
        // PBKDF2 takes a moment: wait for a pause in typing
        const timer = window.setTimeout(() => {
            work().then(
                (value) => live && setGot({ inputs, value }),
                (e: Error) => live && setGot({ inputs, error: e.message }),
            );
        }, 300);
        return () => {
            live = false;
            window.clearTimeout(timer);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps -- `inputs` stands for what `work` reads
    }, [ready, inputs]);
    const shown = ready ? got : null;
    return { shown, current: shown?.inputs === inputs ? shown : null };
}

function Block({ title, text }: { title: string; text: string }) {
    return (
        <section className="border-b border-slate-200 dark:border-white/10">
            <h3 className="bg-slate-50 px-4 py-1.5 text-xs font-semibold text-slate-600 dark:bg-zinc-800 dark:text-slate-300">
                {title}
            </h3>
            <div className="sec-swap px-1">
                <CodeView text={text} language="text" wrap />
            </div>
        </section>
    );
}

/** What Save, Share and Email keep: the encrypted text and how it was made. Never the password. */
function encryptedReport(cipher: string, format: AesFormat, use: Use): Report {
    const how = `${AES_FORMAT_NAMES[format]} · ${use === 'key' ? 'a key' : 'a password'}`;
    return {
        cards: [{ label: 'Encrypted text', text: cipher, detail: how }],
        text: cipher,
        file: 'encrypted.txt',
        summary: how,
    };
}

function AesEncrypt({ operation }: { operation: Operation }) {
    const [text, setText] = useState('');
    const [secret, setSecret] = useState('');
    // Open in tool (AI Workspace): the text only, never the password or key
    useHandedInput(operation.initialInput, text, setText);
    const [format, setFormat] = usePreference<AesFormat>('aes.format', 'gcm');
    const [chosenUse, setUse] = usePreference<Use>('aes.use', 'password');
    const use: Use = format === 'openssl' ? 'password' : chosenUse;
    const credential = use === 'key' ? 'key' : 'password';
    const ready = !!text && !!secret;
    const inputs = JSON.stringify([text, secret, format, use]);
    const { shown, current } = useLive(inputs, ready, () =>
        encryptText(text, secret, { format, useKey: use === 'key' }),
    );

    const { publish } = operation;
    useEffect(() => {
        publish(current?.value ? encryptedReport(current.value, format, use) : undefined);
    }, [current?.value, format, use, publish]);

    return (
        <div data-enter-group className={SPLIT}>
            <TextPane
                title="Text"
                text={text}
                setText={setText}
                placeholder="The text to encrypt"
                settings={
                    <SecretBox
                        label={use === 'key' ? 'Key' : 'Password'}
                        placeholder={
                            use === 'key' ? '64 hex characters, or base64' : 'The password'
                        }
                        value={secret}
                        onChange={setSecret}
                        className="w-48 flex-none basis-auto sm:w-60"
                    />
                }
                footer={
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2">
                        <BarSelect
                            label="Cipher"
                            value={format}
                            onChange={setFormat}
                            options={CIPHERS}
                        />
                        <BarSelect
                            label="Use"
                            value={use}
                            onChange={setUse}
                            options={USES}
                            disabled={format === 'openssl'}
                        />
                    </div>
                }
            />
            <Panel
                fill
                title={operation.result?.snapshot ? 'Saved text' : 'Encrypted'}
                actions={
                    current?.value && (
                        <ResultActions
                            operation={operation}
                            copyLabel="encrypted text"
                            filename="encrypted.txt"
                        />
                    )
                }
            >
                <Motion
                    motionKey={
                        !ready ? 'empty' : !shown ? 'busy' : shown.error ? 'error' : 'cipher'
                    }
                    className="flex min-h-0 flex-1 flex-col"
                >
                    {!ready ? (
                        <Empty
                            task="aes-encrypt"
                            title={text ? `Enter a ${credential}` : 'Add text to encrypt'}
                        >
                            {text
                                ? `Fill in the ${credential} field above your text to encrypt it automatically.`
                                : `Write or paste text in the editor and enter a ${credential}. The encrypted text updates automatically in your browser.`}
                        </Empty>
                    ) : !shown ? (
                        <WorkSkeleton kind="report" label="Encrypting…" />
                    ) : shown.error ? (
                        <div className="p-4">
                            <ToolError message={shown.error} />
                        </div>
                    ) : (
                        <div aria-live="polite" className="sec-cascade">
                            <Block title={AES_FORMAT_NAMES[format]} text={shown.value ?? ''} />
                            <section className="grid gap-2 px-4 py-3 text-sm text-slate-600 dark:text-slate-300">
                                {format === 'openssl' ? (
                                    <>
                                        <p>Save it as encrypted.txt and decrypt it with:</p>
                                        <div className="flex items-center gap-2">
                                            <code className="min-w-0 flex-1 rounded-lg bg-slate-50 px-3 py-2 font-mono text-xs break-all dark:bg-zinc-800">
                                                {OPENSSL_DECRYPT}
                                            </code>
                                            <CopyChip
                                                text={OPENSSL_DECRYPT}
                                                what="command"
                                                iconOnly
                                            />
                                        </div>
                                    </>
                                ) : (
                                    <p>
                                        Read it back under Decrypt, with the same{' '}
                                        {use === 'key' ? 'key' : 'password'}. Each run gives
                                        different text: a new random{' '}
                                        {use === 'key' ? 'IV' : 'salt and IV'} every time.
                                    </p>
                                )}
                            </section>
                        </div>
                    )}
                </Motion>
            </Panel>
        </div>
    );
}

/** Decrypt: the format says itself which cipher, and whether a password or a key opens it. */
function AesDecrypt({ operation }: { operation: Operation }) {
    const [text, setText] = useState('');
    const [secret, setSecret] = useState('');
    // Open in tool (AI Workspace): the text only, never the password or key
    useHandedInput(operation.initialInput, text, setText);
    const found = useMemo(() => {
        if (!text.trim()) return null;
        try {
            return inspectCipher(text);
        } catch (e) {
            return { error: (e as Error).message };
        }
    }, [text]);
    const ok = found && !('error' in found) ? found : null;
    const ready = !!ok && !!secret;
    const inputs = JSON.stringify([text, secret]);
    const { shown, current } = useLive(inputs, ready, () => decryptText(text, secret));

    // Copy and Download read the published text; this task never saves or shares it
    const { publish } = operation;
    useEffect(() => {
        publish(
            current?.value
                ? {
                      cards: [{ label: 'Decrypted text', text: current.value.text }],
                      text: current.value.text,
                      file: 'decrypted.txt',
                  }
                : undefined,
        );
    }, [current?.value, publish]);

    const how = ok
        ? `${AES_FORMAT_NAMES[ok.format]} · ${ok.usedKey ? 'takes a key' : 'takes a password'}`
        : '';
    const credential = ok?.usedKey ? 'key' : 'password';
    const error = found && 'error' in found ? found.error : shown?.error;
    return (
        <div data-enter-group className={SPLIT}>
            <TextPane
                title="Encrypted text"
                text={text}
                setText={setText}
                placeholder="Paste the encrypted text (this tool’s, or openssl enc -a output)"
                meta={how || undefined}
                settings={
                    <SecretBox
                        label={ok?.usedKey ? 'Key' : 'Password'}
                        placeholder={ok?.usedKey ? 'The key, in hex or base64' : 'The password'}
                        value={secret}
                        onChange={setSecret}
                        className="w-48 flex-none basis-auto sm:w-60"
                    />
                }
            />
            <Panel
                fill
                title="Decrypted"
                actions={
                    current?.value && (
                        <ResultActions
                            operation={operation}
                            copyLabel="decrypted text"
                            filename="decrypted.txt"
                        />
                    )
                }
            >
                <Motion
                    motionKey={error ? 'error' : !ready ? 'empty' : !shown ? 'busy' : 'plain'}
                    className="flex min-h-0 flex-1 flex-col"
                >
                    {error ? (
                        <div className="p-4">
                            <ToolError message={error} />
                        </div>
                    ) : !ready ? (
                        <Empty
                            task="aes-decrypt"
                            title={ok ? `Enter the ${credential}` : 'Add text to decrypt'}
                        >
                            {ok
                                ? `Fill in the ${credential} field above the encrypted text to decrypt it automatically.`
                                : 'Paste text encrypted here or with openssl enc. The workspace identifies which credential it needs.'}
                        </Empty>
                    ) : !shown?.value ? (
                        <WorkSkeleton kind="report" label="Decrypting…" />
                    ) : (
                        <div aria-live="polite" className="sec-cascade">
                            <Block title={how} text={shown.value.text} />
                        </div>
                    )}
                </Motion>
            </Panel>
        </div>
    );
}

export default function AesTool({ task, operation }: { task: TaskId; operation: Operation }) {
    return task === 'aes-decrypt' ? (
        <AesDecrypt operation={operation} />
    ) : (
        <AesEncrypt operation={operation} />
    );
}

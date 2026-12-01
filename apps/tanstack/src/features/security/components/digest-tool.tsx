import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
    computeAllHashes,
    computeAllHmacs,
    HASH_ALGORITHMS,
    HMAC_ALGORITHMS,
} from '@legacy/hash/utils/hash-operations';
import { ImportDialog } from '@/features/json/components/import-dialog';
import { ResultActions, ResultValue, resultDividers, ToolError } from './security-results';
import type { Operation, Report } from './security-workspace';
import { Empty, Motion, Panel, SecretBox, SPLIT, TextPane } from './security-ui';

export default function DigestTool({ hmac, operation }: { hmac: boolean; operation: Operation }) {
    const [text, setText] = useState('');
    const [secret, setSecret] = useState('');
    const [importOpen, setImportOpen] = useState(false);
    const { clear, run, result, error } = operation;
    const ready = !!text && (!hmac || !!secret);

    useEffect(() => {
        if (!ready) return;
        const timer = window.setTimeout(
            () =>
                run(async () => {
                    const algorithms = hmac ? HMAC_ALGORITHMS : HASH_ALGORITHMS;
                    const hashes: Record<string, string> = hmac
                        ? await computeAllHmacs(text, secret)
                        : await computeAllHashes(text);
                    return {
                        cards: algorithms.map(({ value, label, description }) => ({
                            label,
                            text: hashes[value],
                            detail: description,
                        })),
                    };
                }),
            160,
        );
        return () => window.clearTimeout(timer);
    }, [hmac, ready, run, secret, text]);

    // Keep the last digests on screen while the next ones compute, so typing doesn't flicker
    const [shown, setShown] = useState<Report>();
    if (result && result !== shown) setShown(result);
    const digests = result ?? (ready ? shown : undefined);

    const change = (set: (value: string) => void) => (value: string) => {
        if (!value) clear();
        set(value);
    };
    const changeText = change(setText);
    const loadSample = () => {
        changeText('The quick brown fox jumps over the lazy dog');
        if (hmac) setSecret('example-key');
    };
    return (
        <div data-enter-group className={SPLIT}>
            <TextPane
                title="Message"
                text={text}
                setText={changeText}
                placeholder="Paste, type or drop the message to hash"
                sample={loadSample}
                onImport={() => setImportOpen(true)}
                onFileDrop={(file) => {
                    if (file.size > 5 * 1024 * 1024) {
                        toast.error('Choose a text file smaller than 5 MB');
                        return;
                    }
                    void file.text().then(changeText, () => toast.error('Could not read the file'));
                }}
                top={
                    hmac && (
                        <div className="shrink-0 border-b border-slate-200 px-3 py-2 dark:border-white/10">
                            <SecretBox
                                label="Secret key"
                                placeholder="Secret key"
                                value={secret}
                                onChange={change(setSecret)}
                                className="sm:max-w-none"
                            />
                        </div>
                    )
                }
            />
            <Panel
                fill
                title={hmac ? 'HMAC digests' : 'Digests'}
                actions={
                    digests && (
                        <ResultActions
                            operation={operation}
                            copyLabel="all digests"
                            filename={hmac ? 'hmac.txt' : 'hashes.txt'}
                        />
                    )
                }
            >
                <Motion
                    motionKey={error ? 'error' : digests ? 'digests' : 'empty'}
                    className="flex min-h-0 flex-1 flex-col"
                >
                    {error ? (
                        <div className="p-4">
                            <ToolError message={error} />
                        </div>
                    ) : digests ? (
                        <div aria-live="polite" className={`sec-cascade ${resultDividers}`}>
                            {digests.cards.map((card) => (
                                <ResultValue key={card.label} card={card} code compact />
                            ))}
                        </div>
                    ) : (
                        <Empty
                            task={hmac ? 'hash-hmac' : 'hash-generate'}
                            onSample={loadSample}
                            title={
                                hmac ? 'HMAC digests will appear here' : 'Digests will appear here'
                            }
                        >
                            {hmac
                                ? 'Enter a secret key and a message — HMAC-SHA256, SHA1 and SHA512 update as you type.'
                                : 'Type or drop a message on the left — MD5, SHA-1, SHA-256 and SHA-512 update as you type.'}
                        </Empty>
                    )}
                </Motion>
            </Panel>
            <ImportDialog
                open={importOpen}
                onOpenChange={setImportOpen}
                title="Import text"
                into="the message"
                onImport={changeText}
            />
        </div>
    );
}

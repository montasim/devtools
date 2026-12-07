import { File01Icon } from '@hugeicons/core-free-icons';
import { useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CopyChip } from '@/features/json/components/result/cards-view';
import type { DownloadFormat } from '@/features/json/download/formats';
import { NumberField } from '@/features/utilities/components/kit';
import { generateKeyPair, type KeyPair } from '../key-pair';
import { isRandomTask, type RandomTask } from '../parity-specs';
import {
    RANDOM_ALPHABET,
    RANDOM_ENCODINGS,
    randomSize,
    randomValue,
    type RandomEncoding,
} from '../random-values';
import { KEY_PAIR_TYPES, type SshType } from '../ssh';
import { BarSelect, Empty, Motion, Panel, SplitDownload } from './security-ui';
import { ResultValue, ToolError } from './security-results';
import { WorkSkeleton } from './skeletons';

const encodings = RANDOM_ENCODINGS.map((value) => ({
    value,
    label: value === 'hex' ? 'Hex' : value === 'base64' ? 'Base64' : 'Base64URL',
}));

const pairFiles = [
    ['publicPem', 'Public PEM', 'public.pem'],
    ['privatePem', 'Private PEM', 'private.pem'],
    ['publicJwk', 'Public JWK', 'public.jwk.json'],
    ['privateJwk', 'Private JWK', 'private.jwk.json'],
    ['publicSsh', 'OpenSSH public key', 'id.pub'],
    ['privateSsh', 'OpenSSH private key', 'id'],
] as const;

const format = (label: string, file: string, text: string, primary: boolean): DownloadFormat => ({
    id: file,
    group: 'Data',
    label,
    file,
    icon: File01Icon,
    hint: 'Save ' + label.toLowerCase(),
    isDefault: primary,
    build: async () => ({
        data: text,
        mime: label.includes('JWK') ? 'application/json' : 'text/plain',
    }),
});

export default function RandomValuesPage({ task }: { task: RandomTask | 'keys-generate' }) {
    const random = isRandomTask(task);
    const [size, setSize] = useState(random ? randomSize(task) : 16);
    const [charset, setCharset] = useState(RANDOM_ALPHABET);
    const [encoding, setEncoding] = useState<RandomEncoding>('base64url');
    const [algorithm, setAlgorithm] = useState<SshType>('ed25519');
    const [result, setResult] = useState<string | KeyPair>();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const revision = useRef(0);

    function reset() {
        revision.current++;
        setError('');
        setBusy(false);
        setResult(undefined);
    }

    async function run() {
        const current = ++revision.current;
        setError('');
        setBusy(!random);
        try {
            const output = random
                ? randomValue(task, size, charset, encoding)
                : await generateKeyPair(algorithm);
            if (current === revision.current) setResult(output);
        } catch (failure) {
            if (current === revision.current) {
                setResult(undefined);
                setError((failure as Error).message);
            }
        } finally {
            if (current === revision.current) setBusy(false);
        }
    }

    const text = typeof result === 'string' ? result : result?.publicPem;
    const formats = !result
        ? []
        : typeof result === 'string'
          ? [format('Text', 'random-value.txt', result, true)]
          : pairFiles.map(([key, label, file], index) =>
                format(label, file, result[key], index === 0),
            );
    return (
        <div className="flex h-full min-h-[360px] flex-col" data-enter-group>
            <Panel
                fill
                title={random ? 'Result' : 'Key pair'}
                guide="privacy-result"
                settings={
                    <div
                        data-guide="privacy-options"
                        className="flex min-w-0 flex-wrap items-center gap-2"
                    >
                        {' '}
                        {random ? (
                            <>
                                <NumberField
                                    label={
                                        task === 'random-hex' || task === 'random-key'
                                            ? 'Bytes'
                                            : 'Length'
                                    }
                                    min={1}
                                    max={1024}
                                    value={size}
                                    onChange={(value) => {
                                        reset();
                                        setSize(value);
                                    }}
                                />
                                {task === 'random-key' && (
                                    <BarSelect
                                        label="Encoding"
                                        options={encodings}
                                        value={encoding}
                                        onChange={(value) => {
                                            reset();
                                            setEncoding(value);
                                        }}
                                    />
                                )}
                                {task === 'random-string' && (
                                    <label className="flex items-center gap-2 text-xs">
                                        Character set
                                        <Input
                                            className="h-8 min-w-0 font-mono"
                                            maxLength={8192}
                                            value={charset}
                                            onChange={(event) => {
                                                reset();
                                                setCharset(event.target.value);
                                            }}
                                        />
                                    </label>
                                )}
                            </>
                        ) : (
                            <BarSelect
                                label="Algorithm"
                                options={KEY_PAIR_TYPES}
                                value={algorithm}
                                onChange={(value) => {
                                    reset();
                                    setAlgorithm(value);
                                }}
                            />
                        )}
                    </div>
                }
                actions={
                    <>
                        <Button size="sm" onClick={() => void run()} disabled={busy}>
                            Generate
                        </Button>
                        {text && !busy && (
                            <CopyChip text={text} what={random ? 'value' : 'public PEM'} />
                        )}
                        <SplitDownload formats={formats} disabled={!result || busy} />
                    </>
                }
            >
                <Motion
                    motionKey={busy ? 'busy' : error || text || 'empty'}
                    className="flex min-h-0 flex-1 flex-col"
                >
                    {busy ? (
                        <WorkSkeleton kind="keys" label="Generating keys" />
                    ) : error ? (
                        <div className="p-4">
                            <ToolError message={error} />
                        </div>
                    ) : typeof result === 'string' ? (
                        <ResultValue card={{ label: 'Generated value', text: result }} code />
                    ) : result ? (
                        <div className="sec-cascade divide-y divide-slate-200 dark:divide-white/10">
                            <ResultValue
                                card={{ label: 'SSH fingerprint', text: result.fingerprint }}
                                code
                            />
                            {pairFiles.map(([key, label, file]) => (
                                <ResultValue
                                    key={key}
                                    card={{ label, text: result[key], file }}
                                    code
                                />
                            ))}
                        </div>
                    ) : (
                        <Empty task={task} title="The result will appear here">
                            Choose settings, then select Generate.
                        </Empty>
                    )}
                </Motion>
            </Panel>
        </div>
    );
}

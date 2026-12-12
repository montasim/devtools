import { File01Icon, LockIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useEffect, useRef, useState } from 'react';

import { InspectorSection, ModeLayout } from '@/components/workspace/mode';
import { GeneratedValue, SessionList } from './generators';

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

const NOUN: Record<RandomTask, string> = {
    'random-string': 'random string',
    'random-hex': 'hex value',
    'random-key': 'key',
    'random-pin': 'PIN',
};
/** The last values made in this tab, per tool: in memory only. */
const sessions: Partial<Record<RandomTask, string[]>> = {};

/** Bits of randomness in a value made with these settings, and the label the meter shows. */
export function randomStrength(task: RandomTask, size: number, charset: string) {
    const symbols =
        task === 'random-pin' ? 10 : task === 'random-string' ? new Set(charset).size : 256;
    const bits = Math.round(size * Math.log2(Math.max(symbols, 1)));
    const label = bits < 50 ? 'Weak' : bits < 72 ? 'Fair' : bits < 100 ? 'Strong' : 'Very strong';
    return { bits, label };
}

/** Random strings, hex, keys and PINs: one value with Copy and New, options in the inspector. */
function RandomGenerator({ task }: { task: RandomTask }) {
    const [size, setSize] = useState(randomSize(task));
    const [charset, setCharset] = useState(RANDOM_ALPHABET);
    const [encoding, setEncoding] = useState<RandomEncoding>('base64url');
    const [value, setValue] = useState<string>();
    const [error, setError] = useState('');
    const [history, setHistory] = useState(sessions[task] ?? []);
    const make = () => {
        try {
            const next = randomValue(task, size, charset, encoding);
            setValue(next);
            setError('');
            sessions[task] = [next, ...(sessions[task] ?? [])].slice(0, 5);
            setHistory(sessions[task]);
        } catch (failure) {
            setValue(undefined);
            setError((failure as Error).message);
        }
    };
    // A new value on arrival and after every settings change
    useEffect(() => {
        const timer = window.setTimeout(make, 80);
        return () => window.clearTimeout(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps -- make reads these settings
    }, [size, charset, encoding]);
    const noun = NOUN[task];
    return (
        <div data-enter-group className="flex h-full min-h-[360px] flex-col">
            <ModeLayout
                sheet="Options"
                options={
                    <span className="inline-flex items-center gap-1.5">
                        <HugeiconsIcon icon={LockIcon} className="size-4" />
                        Never saved or shared
                    </span>
                }
                inspector={
                    <>
                        <InspectorSection title="Options">
                            <div data-guide="privacy-options" className="grid gap-2.5">
                                <NumberField
                                    label={
                                        task === 'random-hex' || task === 'random-key'
                                            ? 'Bytes'
                                            : 'Length'
                                    }
                                    min={1}
                                    max={1024}
                                    value={size}
                                    onChange={setSize}
                                />
                                {task === 'random-key' && (
                                    <BarSelect
                                        label="Encoding"
                                        options={encodings}
                                        value={encoding}
                                        onChange={setEncoding}
                                    />
                                )}
                                {task === 'random-string' && (
                                    <label className="grid gap-1 text-xs text-subtle">
                                        Character set
                                        <Input
                                            className="h-8 min-w-0 font-mono"
                                            maxLength={8192}
                                            value={charset}
                                            onChange={(event) => setCharset(event.target.value)}
                                        />
                                    </label>
                                )}
                            </div>
                        </InspectorSection>
                        <SessionList values={history.slice(1)} noun={noun} />
                    </>
                }
                status="Generated on this device with crypto.getRandomValues"
            >
                <Motion
                    motionKey={error || value || 'empty'}
                    className="flex min-h-0 flex-1 flex-col"
                    data-guide="privacy-result"
                >
                    {error ? (
                        <div className="p-4">
                            <ToolError message={error} />
                        </div>
                    ) : value ? (
                        <GeneratedValue
                            text={value}
                            noun={noun}
                            onNew={make}
                            strength={randomStrength(task, size, charset)}
                            actions={
                                <SplitDownload
                                    formats={[format('Text', 'random-value.txt', value, true)]}
                                />
                            }
                        />
                    ) : (
                        <WorkSkeleton kind="report" label={'Making a ' + noun} />
                    )}
                </Motion>
            </ModeLayout>
        </div>
    );
}

export default function RandomValuesPage({ task }: { task: RandomTask | 'keys-generate' }) {
    return isRandomTask(task) ? <RandomGenerator task={task} /> : <KeyPairPage task={task} />;
}

function KeyPairPage({ task }: { task: RandomTask | 'keys-generate' }) {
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

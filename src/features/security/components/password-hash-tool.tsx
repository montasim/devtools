import { AlertCircleIcon, CheckmarkCircle02Icon } from '@hugeicons/core-free-icons';
import { useState } from 'react';
import {
    ALGORITHM_OPTIONS,
    BCRYPT_ROUNDS,
    DEFAULT_ARGON2_OPTIONS,
    DEFAULT_BCRYPT_OPTIONS,
    hashPassword,
    verifyPassword,
    type PasswordAlgorithm,
} from '@legacy/password-hash/utils/password-hash';
import { checkBcryptLength, detectHashType, verifiableHash } from '@/features/security/checks';
import { useHandedInput } from '@/features/library/paste-input';
import { PaneButton } from '@/features/json/components/editor-panel';
import { SuccessBanner } from '@/features/json/components/result/stat-card';
import { ResultActions, ResultValue, ToolError } from './security-results';
import type { Operation } from './security-workspace';
import {
    Choice,
    Empty,
    Motion,
    muted,
    Panel,
    reportKey,
    SecretField,
    SPLIT,
    TextField,
    WorkForm,
} from './security-ui';
import { WorkSkeleton } from './skeletons';
import { FieldError } from '@/features/utilities/components/kit';

export default function PasswordHashTool({
    verify,
    operation,
}: {
    verify: boolean;
    operation: Operation;
}) {
    const [password, setPassword] = useState('');
    const [encoded, setEncoded] = useState('');
    const [algorithm, setAlgorithm] = useState<PasswordAlgorithm>('bcrypt');
    const [rounds, setRounds] = useState(String(DEFAULT_BCRYPT_OPTIONS.rounds));
    const [iterations, setIterations] = useState(DEFAULT_ARGON2_OPTIONS.iterations);
    const [memorySize, setMemorySize] = useState(DEFAULT_ARGON2_OPTIONS.memorySize);
    const detected = detectHashType(encoded.trim());
    // Values passed in directly (the sample) or the fields' current ones
    const run = (pw = password, enc = encoded) =>
        operation.run(async () => {
            if (verify) {
                const hash = enc.trim();
                const kind = verifiableHash(hash);
                const { match, timeMs } = await verifyPassword(pw, hash);
                return {
                    match,
                    summary: match ? 'Password matches' : 'Password does not match',
                    cards: [
                        {
                            label: 'Verification',
                            text: match ? 'Match' : 'No match',
                            detail: `${kind} · ${timeMs} ms`,
                        },
                    ],
                };
            }
            if (algorithm === 'bcrypt') checkBcryptLength(pw);
            const result = await hashPassword(
                pw,
                algorithm,
                { rounds: Number(rounds) },
                {
                    ...DEFAULT_ARGON2_OPTIONS,
                    iterations,
                    memorySize,
                },
            );
            return {
                text: result.hash,
                file: 'password-hash.txt',
                cards: [
                    {
                        label: 'Encoded hash',
                        text: result.hash,
                        detail: `${result.algorithm} · ${result.timeMs} ms`,
                    },
                ],
            };
        });
    // Open in tool (AI Workspace) hands the password over in memory; Verify still needs the hash
    useHandedInput(operation.initialInput, password, setPassword, verify ? undefined : () => run());
    const { result, error } = operation;
    return (
        <div data-enter-group className={SPLIT}>
            <Panel
                fill
                title={verify ? 'Password and hash' : 'Password and algorithm'}
                actions={
                    (password || encoded) && (
                        <PaneButton
                            danger
                            onClick={() => {
                                operation.clear();
                                setPassword('');
                                setEncoded('');
                            }}
                        >
                            Clear input
                        </PaneButton>
                    )
                }
            >
                <WorkForm
                    action={verify ? 'Verify password' : 'Hash password'}
                    busy={operation.busy}
                    disabled={!password || (verify && !detected)}
                    run={run}
                >
                    <SecretField
                        label="Password"
                        value={password}
                        onChange={(value) => {
                            operation.clear();
                            setPassword(value);
                        }}
                    />
                    {verify ? (
                        <>
                            <label className="grid w-full gap-1.5 text-sm font-medium">
                                Encoded hash
                                <textarea
                                    value={encoded}
                                    spellCheck={false}
                                    autoComplete="off"
                                    rows={3}
                                    className="w-full resize-y rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm font-normal focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30 focus:outline-none dark:border-white/10 dark:bg-zinc-900"
                                    placeholder="$2b$10$… or $argon2id$…"
                                    onChange={(event) => {
                                        operation.clear();
                                        setEncoded(event.target.value);
                                    }}
                                />
                            </label>
                            {detected && <p className={muted}>Detected algorithm · {detected}</p>}
                            <FieldError
                                message={
                                    encoded.trim() && !detected
                                        ? 'Not a bcrypt or Argon2 hash: it starts with $2b$ or $argon2id$'
                                        : undefined
                                }
                            />
                        </>
                    ) : (
                        <>
                            <Choice
                                label="Algorithm"
                                value={algorithm}
                                onChange={(value) => {
                                    operation.clear();
                                    setAlgorithm(value);
                                }}
                                options={ALGORITHM_OPTIONS}
                            />
                            <p className={muted}>
                                {
                                    ALGORITHM_OPTIONS.find((item) => item.value === algorithm)
                                        ?.description
                                }
                            </p>
                            {algorithm === 'bcrypt' ? (
                                <Choice
                                    label="Cost factor"
                                    value={rounds}
                                    onChange={(value) => {
                                        operation.clear();
                                        setRounds(value);
                                    }}
                                    options={BCRYPT_ROUNDS.map((value) => ({
                                        value: String(value),
                                        label: String(value),
                                    }))}
                                />
                            ) : (
                                <div className="grid w-full gap-3 sm:grid-cols-2">
                                    <TextField
                                        label="Iterations"
                                        type="number"
                                        required
                                        min={1}
                                        max={100}
                                        value={Number.isNaN(iterations) ? '' : iterations}
                                        onChange={(event) => {
                                            operation.clear();
                                            setIterations(event.target.valueAsNumber);
                                        }}
                                    />
                                    <TextField
                                        label="Memory (KiB)"
                                        type="number"
                                        required
                                        min={1024}
                                        max={262144}
                                        value={Number.isNaN(memorySize) ? '' : memorySize}
                                        onChange={(event) => {
                                            operation.clear();
                                            setMemorySize(event.target.valueAsNumber);
                                        }}
                                    />
                                </div>
                            )}
                        </>
                    )}
                </WorkForm>
            </Panel>
            <Panel
                fill
                title={
                    result?.snapshot ? 'Saved result' : verify ? 'Verification' : 'Password hash'
                }
                actions={
                    result && (
                        <ResultActions
                            operation={operation}
                            filename={verify ? 'password-verification.txt' : 'password-hash.txt'}
                        />
                    )
                }
            >
                <Motion
                    motionKey={
                        error
                            ? 'error'
                            : operation.busy
                              ? 'busy'
                              : result
                                ? reportKey(result)
                                : 'empty'
                    }
                    className="flex min-h-0 flex-1 flex-col"
                >
                    {error ? (
                        <div className="p-4">
                            <ToolError message={error} />
                        </div>
                    ) : operation.busy ? (
                        <WorkSkeleton
                            kind={verify ? 'verify' : 'hash'}
                            label={
                                verify
                                    ? 'Checking the password against the hash…'
                                    : 'Hashing the password…'
                            }
                        />
                    ) : result ? (
                        verify && !result.snapshot ? (
                            <div aria-live="polite" className="p-4">
                                <SuccessBanner
                                    align="start"
                                    title={result.summary ?? 'Verification'}
                                    body={result.cards[0]?.detail}
                                    icon={result.match ? CheckmarkCircle02Icon : AlertCircleIcon}
                                    tone={result.match ? 'brand' : 'rose'}
                                />
                            </div>
                        ) : (
                            <div aria-live="polite">
                                {result.cards.map((card) => (
                                    <ResultValue key={card.label} card={card} code />
                                ))}
                            </div>
                        )
                    ) : (
                        <Empty
                            task={verify ? 'password-verify' : 'password-hash'}
                            title={
                                verify
                                    ? 'The verdict will appear here'
                                    : 'The hash will appear here'
                            }
                        >
                            {verify
                                ? 'Enter the password and its encoded bcrypt or Argon2 hash, then Verify password.'
                                : 'Enter a password, pick bcrypt or Argon2id, then Hash password. Nothing leaves your browser.'}
                        </Empty>
                    )}
                </Motion>
            </Panel>
        </div>
    );
}

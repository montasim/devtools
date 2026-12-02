import { RefreshIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useEffect } from 'react';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { PaneDivider } from '@/features/json/components/editor-panel';
import { CopyChip } from '@/features/json/components/result/cards-view';
import {
    CHARSETS,
    DEFAULT_CONFIG,
    calculateEntropy,
    evaluateStrength,
    generatePasswords,
} from '@legacy/password/utils/password-operations';
import {
    DEFAULT_PASSPHRASE_CONFIG,
    evaluatePassphraseStrength,
    generatePassphrases,
} from '@legacy/passphrase/utils/passphrase-operations';
import { cn } from '@/lib/utils';

import { useGeneratorPreferences } from '../generator-preferences';
import { ResultActions, ToolError } from './security-results';
import type { Operation, Report } from './security-workspace';
import { Bar, BarSelect, Card, Empty, Motion } from './security-ui';

type PasswordConfig = typeof DEFAULT_CONFIG;
type PhraseConfig = typeof DEFAULT_PASSPHRASE_CONFIG;

const COUNT = 5;
const separators = [
    { value: '-', label: 'Hyphen (-)' },
    { value: '.', label: 'Dot (.)' },
    { value: '_', label: 'Underscore (_)' },
    { value: ' ', label: 'Space' },
] as const;
const cases = [
    { value: 'lower', label: 'lowercase' },
    { value: 'upper', label: 'UPPERCASE' },
    { value: 'capitalize', label: 'Capitalize' },
] as const;
/** Strength labels from weakest to strongest, coloured like the strength checker. */
const TONE: Record<string, string> = {
    'Very Weak': 'bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300',
    Weak: 'bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300',
    Fair: 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300',
};
const STRONG = 'bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-300';

function generate(phraseMode: boolean, password: PasswordConfig, phrase: PhraseConfig): Report {
    const output = phraseMode
        ? generatePassphrases(phrase, COUNT)
        : generatePasswords(password, COUNT);
    return {
        phraseMode,
        text: output.join('\n'),
        cards: output.map((text, index) => {
            const phraseStrength = phraseMode ? evaluatePassphraseStrength(text) : null;
            return {
                label: `${phraseMode ? 'Passphrase' : 'Password'} ${index + 1}`,
                text,
                group: phraseStrength?.label ?? evaluateStrength(text).label,
                detail: `${phraseStrength?.entropy ?? calculateEntropy(text)} bits of entropy`,
            };
        }),
    };
}

function Range({
    label,
    min,
    max,
    value,
    onChange,
}: {
    label: string;
    min: number;
    max: number;
    value: number;
    onChange: (value: number) => void;
}) {
    return (
        <label className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            {label}
            <input
                className="w-28 accent-brand-600 sm:w-36"
                type="range"
                min={min}
                max={max}
                value={value}
                onChange={(event) => onChange(event.target.valueAsNumber)}
            />
            <span className="w-7 font-mono text-slate-800 tabular-nums dark:text-slate-100">
                {value}
            </span>
        </label>
    );
}

const Check = ({
    checked,
    onChange,
    children,
}: {
    checked: boolean;
    onChange: (value: boolean) => void;
    children: React.ReactNode;
}) => (
    <label className="flex cursor-pointer items-center gap-1.5 text-xs text-slate-700 dark:text-slate-200">
        <Checkbox checked={checked} onCheckedChange={(next) => onChange(next === true)} />
        {children}
    </label>
);

/** Password and passphrase generator: settings in the card's bar, fresh values whenever one changes. */
export default function Generators({
    phraseOnly,
    operation,
}: {
    phraseOnly: boolean;
    operation: Operation;
}) {
    const phraseKey = phraseOnly ? 'passphrase' : 'passwordPhrase';
    const password = useGeneratorPreferences((s) => s.password) ?? DEFAULT_CONFIG;
    const phrase = useGeneratorPreferences((s) => s[phraseKey]) ?? DEFAULT_PASSPHRASE_CONFIG;
    const setPreference = useGeneratorPreferences((s) => s.setPreference);
    const setPassword = (value: PasswordConfig) => setPreference('password', value);
    const setPhrase = (value: PhraseConfig) => setPreference(phraseKey, value);
    const phraseMode = phraseOnly || password.mode === 'passphrase';
    const valid = phraseMode || Object.values(password.charsets).some(Boolean);
    const { run, result, error } = operation;
    const regenerate = () => run(() => generate(phraseMode, password, phrase));

    // New values on arrival and after every settings change (the slider settles first)
    useEffect(() => {
        if (!valid) return;
        const timer = window.setTimeout(
            () => run(() => generate(phraseMode, password, phrase)),
            80,
        );
        return () => window.clearTimeout(timer);
    }, [password, phrase, phraseMode, run, valid]);

    const noun = phraseMode ? 'passphrase' : 'password';
    return (
        <Card label={phraseOnly ? 'Passphrase generator' : 'Password generator'}>
            <Bar
                className="gap-x-4 gap-y-2"
                actions={
                    <>
                        {result && (
                            <>
                                <ResultActions
                                    operation={operation}
                                    copyLabel={`all ${noun}s`}
                                    filename={`${noun}s.txt`}
                                />
                                <PaneDivider />
                            </>
                        )}
                        <Button
                            variant="primary"
                            size="sm"
                            disabled={!valid || operation.busy}
                            onClick={regenerate}
                        >
                            {/* Turns once for every new set */}
                            <HugeiconsIcon
                                key={result?.text}
                                icon={RefreshIcon}
                                size={14}
                                className="sec-turn"
                            />
                            Generate
                        </Button>
                    </>
                }
            >
                {!phraseOnly && (
                    <BarSelect
                        label="Type"
                        value={password.mode}
                        onChange={(mode) => setPassword({ ...password, mode })}
                        options={[
                            { value: 'password', label: 'Random characters' },
                            { value: 'passphrase', label: 'Memorable words' },
                        ]}
                    />
                )}
                {phraseMode ? (
                    <>
                        <Range
                            label="Words"
                            min={3}
                            max={12}
                            value={phrase.wordCount}
                            onChange={(wordCount) => setPhrase({ ...phrase, wordCount })}
                        />
                        <BarSelect
                            label="Separator"
                            value={phrase.separator}
                            onChange={(separator) => setPhrase({ ...phrase, separator })}
                            options={separators}
                        />
                        {phraseOnly && (
                            <BarSelect
                                label="Case"
                                value={phrase.caseMode}
                                onChange={(caseMode) => setPhrase({ ...phrase, caseMode })}
                                options={cases}
                            />
                        )}
                        <Check
                            checked={!!phrase.includeNumber}
                            onChange={(includeNumber) => setPhrase({ ...phrase, includeNumber })}
                        >
                            Include a number
                        </Check>
                    </>
                ) : (
                    <>
                        <Range
                            label="Length"
                            min={4}
                            max={128}
                            value={password.length}
                            onChange={(length) => setPassword({ ...password, length })}
                        />
                        <fieldset className="flex flex-wrap items-center gap-x-3 gap-y-1">
                            <legend className="sr-only">Character sets</legend>
                            {CHARSETS.map((charset) => (
                                <Check
                                    key={charset.id}
                                    checked={password.charsets[charset.id]}
                                    onChange={(on) =>
                                        setPassword({
                                            ...password,
                                            charsets: { ...password.charsets, [charset.id]: on },
                                        })
                                    }
                                >
                                    {charset.label.split(' (')[0]}
                                </Check>
                            ))}
                        </fieldset>
                        <Check
                            checked={password.excludeAmbiguous}
                            onChange={(excludeAmbiguous) =>
                                setPassword({ ...password, excludeAmbiguous })
                            }
                        >
                            No look-alikes
                        </Check>
                    </>
                )}
            </Bar>
            <Motion
                motionKey={!valid ? 'invalid' : error ? 'error' : (result?.text ?? '')}
                className="ws-scroll min-h-0 flex-1 overflow-y-auto"
            >
                {!valid ? (
                    <Empty task="password-generate" title="Pick at least one character set">
                        Tick uppercase, lowercase, numbers or symbols in the bar above.
                    </Empty>
                ) : error ? (
                    <div className="p-4">
                        <ToolError message={error} />
                    </div>
                ) : (
                    <ul
                        aria-live="polite"
                        className="divide-y divide-slate-200 dark:divide-white/10"
                    >
                        {result?.cards.map((card) => (
                            <li
                                key={card.label}
                                className="sec-row flex min-w-0 items-center gap-4 px-4 py-4 hover:bg-slate-50/70 dark:hover:bg-white/[0.02]"
                            >
                                <div className="min-w-0 flex-1">
                                    <p
                                        className={cn(
                                            'text-lg break-all whitespace-pre-wrap text-slate-900 dark:text-white',
                                            phraseMode ? 'font-medium' : 'font-mono',
                                        )}
                                    >
                                        {card.text}
                                    </p>
                                    <p className="mt-1 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                                        <span
                                            className={cn(
                                                'rounded-full px-2 py-0.5 font-medium',
                                                card.group && (TONE[card.group] ?? STRONG),
                                            )}
                                        >
                                            {card.group}
                                        </span>
                                        {card.detail}
                                    </p>
                                </div>
                                <CopyChip text={card.text} what={card.label.toLowerCase()} />
                            </li>
                        ))}
                    </ul>
                )}
            </Motion>
        </Card>
    );
}

import { LockIcon, RefreshIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Segmented } from '@/components/ui/segmented';
import { Banner, InspectorSection, ModeLayout } from '@/components/workspace/mode';
import { CopyChip } from '@/features/json/components/result/cards-view';
import { usePreference } from '@/features/utilities/preferences';
import { CHARSETS, DEFAULT_CONFIG } from '@legacy/password/utils/password-operations';
import { DEFAULT_PASSPHRASE_CONFIG } from '@legacy/passphrase/utils/passphrase-operations';
import { cn } from '@/lib/utils';

import { CASES, SEPARATORS } from '../checks';
import { generateSet, type PasswordConfig, type PhraseConfig } from '../generate';
import { useGeneratorPreferences } from '../generator-preferences';
import { ToolError } from './security-results';
import type { Operation, Report } from './security-workspace';
import { Empty, Motion } from './security-ui';

/** What Save, Share, Recent and Email keep: the settings, never the generated values. */
interface SavedSettings {
    password?: PasswordConfig;
    phrase?: PhraseConfig;
}

function generate(
    phraseOnly: boolean,
    phraseMode: boolean,
    password: PasswordConfig,
    phrase: PhraseConfig,
): Report {
    const set = generateSet(phraseMode, password, phrase, 1);
    const settings: SavedSettings = phraseOnly ? { phrase } : { password, phrase };
    return {
        phraseMode,
        text: set.map((item) => item.text).join('\n'),
        shareText: JSON.stringify(settings, null, 2),
        cards: set.map(({ text, strength, entropy }, index) => ({
            label: `${phraseMode ? 'Passphrase' : 'Password'} ${index + 1}`,
            text,
            group: strength,
            detail: `${entropy} bits of entropy`,
        })),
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
        <label className="flex items-center gap-2 text-xs text-subtle">
            {label}
            <input
                className="min-w-0 flex-1 accent-brand-600"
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

type Kind = 'password' | 'passphrase' | 'pin';
const PIN_CHARSETS = { uppercase: false, lowercase: false, numbers: true, symbols: false };
/** The last values made in this tab: kept in memory only, gone when the tab closes. */
let sessionValues: string[] = [];

/**
 * Password, passphrase and PIN generator, as in a password manager: one large value with Copy and
 * New, a strength meter, the options in the inspector. Nothing is saved or shared.
 */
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
    const [pin, setPin] = usePreference('security.generator-pin', false);
    const [pinLength, setPinLength] = usePreference('security.pin-length', 6);
    const kind: Kind = phraseOnly ? 'passphrase' : pin ? 'pin' : password.mode;
    const phraseMode = kind === 'passphrase';
    const config: PasswordConfig =
        kind === 'pin'
            ? {
                  ...password,
                  mode: 'password',
                  length: pinLength,
                  charsets: PIN_CHARSETS,
                  excludeAmbiguous: false,
              }
            : password;
    const valid = phraseMode || Object.values(config.charsets).some(Boolean);
    const { run, result, error } = operation;
    const [history, setHistory] = useState(sessionValues);
    // Each new value joins This session (the last 5)
    const regenerate = () =>
        run(() => {
            const made = generate(phraseOnly, phraseMode, config, phrase);
            sessionValues = [made.text ?? '', ...sessionValues].slice(0, 5);
            setHistory(sessionValues);
            return made;
        });
    const value = result?.cards[0];

    // Reopened from My library: apply the saved settings (a fresh value follows)
    const saved = result?.snapshot ? result.text : undefined;
    useEffect(() => {
        if (!saved) return;
        try {
            const settings = JSON.parse(saved) as SavedSettings;
            if (settings.password && !phraseOnly) setPreference('password', settings.password);
            if (settings.phrase) setPreference(phraseKey, settings.phrase);
        } catch {
            // Saved before settings were kept: the current settings stay
        }
    }, [saved, phraseOnly, phraseKey, setPreference]);

    // A new value on arrival and after every settings change (the slider settles first)
    const configKey = JSON.stringify([config, phrase, phraseMode]);
    useEffect(() => {
        if (!valid) return;
        const timer = window.setTimeout(regenerate, 80);
        return () => window.clearTimeout(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps -- configKey stands for the settings
    }, [configKey, valid]);

    const noun = kind === 'pin' ? 'PIN' : kind;
    const bits = Number(value?.detail?.match(/\d+/)?.[0] ?? 0);
    const short = kind === 'password' && password.length < 14;
    const options = phraseMode ? (
        <>
            <Range
                label="Words"
                min={3}
                max={12}
                value={phrase.wordCount}
                onChange={(wordCount) => setPhrase({ ...phrase, wordCount })}
            />
            <Field label="Separator">
                <select
                    className="h-8 rounded-md border border-line bg-surface px-2 text-[12.5px]"
                    value={phrase.separator}
                    onChange={(event) => setPhrase({ ...phrase, separator: event.target.value })}
                >
                    {SEPARATORS.map((option) => (
                        <option key={option.value} value={option.value}>
                            {option.label}
                        </option>
                    ))}
                </select>
            </Field>
            {phraseOnly && (
                <Field label="Case">
                    <select
                        className="h-8 rounded-md border border-line bg-surface px-2 text-[12.5px]"
                        value={phrase.caseMode}
                        onChange={(event) =>
                            setPhrase({
                                ...phrase,
                                caseMode: event.target.value as PhraseConfig['caseMode'],
                            })
                        }
                    >
                        {CASES.map((option) => (
                            <option key={option.value} value={option.value}>
                                {option.label}
                            </option>
                        ))}
                    </select>
                </Field>
            )}
            <Check
                checked={!!phrase.includeNumber}
                onChange={(includeNumber) => setPhrase({ ...phrase, includeNumber })}
            >
                Include a number
            </Check>
        </>
    ) : kind === 'pin' ? (
        <Range label="Digits" min={4} max={12} value={pinLength} onChange={setPinLength} />
    ) : (
        <>
            <Range
                label="Length"
                min={4}
                max={128}
                value={password.length}
                onChange={(length) => setPassword({ ...password, length })}
            />
            <fieldset className="m-0 grid gap-1.5 border-0 p-0">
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
                onChange={(excludeAmbiguous) => setPassword({ ...password, excludeAmbiguous })}
            >
                Avoid look-alikes (l, 1, O, 0)
            </Check>
        </>
    );
    return (
        <div data-enter-group className="flex h-full min-h-[420px] flex-col">
            <ModeLayout
                sheet="Options"
                options={
                    <>
                        {!phraseOnly && (
                            <Segmented
                                variant="spec"
                                ariaLabel="What to generate"
                                value={kind}
                                onChange={(next) => {
                                    setPin(next === 'pin');
                                    if (next !== 'pin') setPassword({ ...password, mode: next });
                                }}
                                items={[
                                    { value: 'password', label: 'Password' },
                                    { value: 'passphrase', label: 'Passphrase' },
                                    { value: 'pin', label: 'PIN' },
                                ]}
                            />
                        )}
                        <span className="inline-flex items-center gap-1.5">
                            <HugeiconsIcon icon={LockIcon} className="size-4" />
                            Never saved or shared
                        </span>
                    </>
                }
                inspector={
                    <>
                        <InspectorSection title="Options">
                            <div data-guide="generator-options" className="grid gap-2.5">
                                {options}
                            </div>
                        </InspectorSection>
                        <SessionList values={history.slice(1)} noun={noun} />
                    </>
                }
                status="Generated on this device with crypto.getRandomValues"
            >
                {short && valid && (
                    <Banner tone="warn" title="Short password">
                        {password.length} characters is weak for accounts that matter. 14 or more is
                        better.
                    </Banner>
                )}
                <Motion
                    motionKey={!valid ? 'invalid' : error ? 'error' : (value?.text ?? '')}
                    className="flex min-h-0 flex-1 flex-col"
                >
                    {!valid ? (
                        <Empty task="password-generate" title="No characters to use">
                            Turn on at least one of uppercase, lowercase, numbers or symbols.{' '}
                            <Button
                                variant="outline"
                                size="sm"
                                className="mx-auto mt-3 flex"
                                onClick={() =>
                                    setPassword({
                                        ...password,
                                        charsets: { ...password.charsets, lowercase: true },
                                    })
                                }
                            >
                                Turn on lowercase
                            </Button>
                        </Empty>
                    ) : error ? (
                        <div className="p-4">
                            <ToolError message={error} />
                        </div>
                    ) : (
                        <GeneratedValue
                            text={value?.text}
                            noun={noun}
                            mono={!phraseMode}
                            busy={operation.busy}
                            onNew={regenerate}
                            strength={value && { label: value.group ?? '', bits }}
                        />
                    )}
                </Motion>
            </ModeLayout>
        </div>
    );
}

const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
    <label className="grid gap-1 text-xs text-subtle">
        {label}
        {children}
    </label>
);

/** One large generated value with Copy and New, and a strength meter when there is one. */
export function GeneratedValue({
    text,
    noun,
    mono = true,
    busy,
    onNew,
    strength,
    actions,
    long,
    children,
}: {
    text?: string;
    noun: string;
    mono?: boolean;
    busy?: boolean;
    onNew: () => void;
    strength?: { label: string; bits: number } | false;
    actions?: React.ReactNode;
    /** Long values (keys) in a smaller size. */
    long?: boolean;
    children?: React.ReactNode;
}) {
    return (
        <div
            data-guide="generator-value"
            className="m-auto grid w-[min(640px,92%)] justify-items-center gap-4 py-8 text-center"
        >
            <p
                aria-live="polite"
                className={cn(
                    'm-0 max-h-[50vh] overflow-y-auto leading-tight break-all text-ink',
                    long ? 'text-[15px]' : 'text-[28px]',
                    mono ? 'font-mono tracking-wide' : 'font-medium',
                )}
            >
                {text}
            </p>
            <div className="flex gap-2">
                {text && <CopyChip text={text} what={noun} iconOnly={false} />}
                <Button variant="outline" size="sm" disabled={busy} onClick={onNew}>
                    <HugeiconsIcon key={text} icon={RefreshIcon} className="sec-turn" />
                    New
                </Button>
                {actions}
            </div>
            {strength && (
                <div className="grid w-full max-w-80 gap-1.5 text-xs text-subtle">
                    <div className="flex justify-between">
                        <span>Strength</span>
                        <span className="text-ink">
                            {strength.label} · {strength.bits} bits
                        </span>
                    </div>
                    <div
                        role="meter"
                        aria-label="Strength"
                        aria-valuemin={0}
                        aria-valuemax={128}
                        aria-valuenow={Math.min(strength.bits, 128)}
                        className="h-1.5 overflow-hidden rounded-full bg-line"
                    >
                        <span
                            className={cn(
                                'block h-full rounded-full transition-[width]',
                                strength.bits < 50
                                    ? 'bg-danger'
                                    : strength.bits < 72
                                      ? 'bg-warn'
                                      : 'bg-brand',
                            )}
                            style={{ width: Math.min(100, (strength.bits / 128) * 100) + '%' }}
                        />
                    </div>
                </div>
            )}
            {children}
        </div>
    );
}

/** This session: the earlier values, in memory until the tab closes. */
export function SessionList({ values, noun }: { values: string[]; noun: string }) {
    return (
        <InspectorSection title="This session">
            {values.length > 0 && (
                <ol className="m-0 grid list-none gap-1 p-0">
                    {values.map((old, i) => (
                        <li key={i + old} className="flex items-center gap-2">
                            <span className="min-w-0 flex-1 truncate font-mono text-xs">{old}</span>
                            <CopyChip text={old} what={'earlier ' + noun} />
                        </li>
                    ))}
                </ol>
            )}
            <p className="m-0 text-subtle">The last 5 values stay here until you close the tab.</p>
        </InspectorSection>
    );
}

import {
    AlertCircleIcon,
    Cancel01Icon,
    CheckmarkCircle02Icon,
    Shield01Icon,
    Tick02Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useEffect, useState } from 'react';

import { calculateEntropy, evaluateStrength } from '@legacy/password/utils/password-strength';
import { StatCard, SuccessBanner } from '@/features/json/components/result/stat-card';
import { cn } from '@/lib/utils';

import type { Operation, Report } from './security-workspace';
import { Bar, Card, Empty, Motion, SecretBox } from './security-ui';

/** An example worth checking: common-word based, so a few checks fail and the report has something to say. */
const SAMPLE_PASSWORD = 'Tr0ub4dor&3';

/** Everything the checker shows, worked out from the password. */
function analyse(password: string) {
    const strength = evaluateStrength(password);
    const unique = new Set(password).size;
    const variety = password ? Math.round((unique / password.length) * 100) : 0;
    const checks = [
        ['At least 8 characters', password.length >= 8],
        ['At least 12 characters', password.length >= 12],
        ['Lowercase letters', /[a-z]/.test(password)],
        ['Uppercase letters', /[A-Z]/.test(password)],
        ['Numbers', /[0-9]/.test(password)],
        ['Special characters', /[^a-zA-Z0-9]/.test(password)],
        [`Character variety (${variety}% unique)`, variety >= 60],
        ['No long repeated sequences', !/(.)\1{2,}/u.test(password)],
        [
            'Avoids common patterns',
            !/^(?:123+$|abc+$|qwerty|password|(?:letmein|welcome|monkey|dragon|master)$)/i.test(
                password,
            ),
        ],
    ] as const;
    const passed = checks.filter(([, ok]) => ok).length;
    return {
        strength,
        unique,
        checks,
        passed,
        entropy: calculateEntropy(password),
        weak: strength.score < 2,
    };
}

/**
 * What Save / Share keep: the verdict, the numbers and every check — never the password itself,
 * so a saved report or a shared link can't leak it.
 */
function strengthReport(password: string): Report {
    const { strength, unique, checks, passed, entropy } = analyse(password);
    const summary = `${strength.label} · ${strength.score + 1} of 5 · ${passed} of ${checks.length} checks passed`;
    return {
        summary,
        cards: [
            { label: 'Strength', text: summary },
            { label: 'Length', text: `${password.length} characters` },
            { label: 'Unique characters', text: String(unique) },
            { label: 'Estimated entropy', text: `${entropy} bits` },
            ...checks.map(([label, ok]) => ({
                label,
                text: ok ? 'Pass' : 'Fail',
                group: 'Checks',
            })),
        ],
        text: [
            'Password strength report (the password itself is not included)',
            '',
            `Strength: ${summary}`,
            `Length: ${password.length} characters · Unique: ${unique} · Entropy: ${entropy} bits`,
            '',
            ...checks.map(([label, ok]) => `${ok ? '✓' : '✗'} ${label}`),
        ].join('\n'),
    };
}

/** Strength checker: type in the bar, the score and every check update below. Nothing is sent anywhere. */
export default function PasswordStrength({ operation }: { operation: Operation }) {
    const [password, setPassword] = useState('');
    const { strength, unique, checks, passed, entropy, weak } = analyse(password);
    const { publish } = operation;
    // Save / Share follow the report as you type (nothing to keep while the box is empty)
    useEffect(() => {
        publish(password ? strengthReport(password) : undefined);
    }, [password, publish]);
    return (
        <Card label="Password strength checker">
            <Bar>
                <SecretBox
                    label="Password to check"
                    placeholder="Type a password to check"
                    value={password}
                    onChange={setPassword}
                />
            </Bar>
            <Motion
                motionKey={password ? 'checked' : 'empty'}
                className="ws-scroll min-h-0 flex-1 overflow-y-auto"
            >
                {!password ? (
                    <Empty
                        task="password-strength"
                        title="The strength check will appear here"
                        onSample={() => setPassword(SAMPLE_PASSWORD)}
                    >
                        Type a password in the bar above. It is checked in your browser and never
                        sent anywhere.
                    </Empty>
                ) : (
                    <div
                        aria-live="polite"
                        className="grid items-start gap-4 p-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"
                    >
                        <div className="sec-cascade grid gap-4">
                            {/* A new verdict settles in */}
                            <div key={strength.label} className="sec-swap">
                                <SuccessBanner
                                    title={strength.label}
                                    body={`${strength.score + 1} of 5 · ${passed} of ${checks.length} checks passed${weak ? ' · try a longer password with more kinds of characters' : ''}`}
                                    icon={weak ? AlertCircleIcon : CheckmarkCircle02Icon}
                                    tone={weak ? 'rose' : 'brand'}
                                />
                            </div>
                            <div className="grid grid-cols-5 gap-1.5" aria-hidden>
                                {[0, 1, 2, 3, 4].map((step) => (
                                    <span
                                        key={step}
                                        className={cn(
                                            'sec-seg h-2 rounded-full',
                                            step > strength.score
                                                ? 'bg-slate-200 dark:bg-white/10'
                                                : weak
                                                  ? 'bg-rose-500'
                                                  : strength.score === 2
                                                    ? 'bg-amber-500'
                                                    : 'bg-brand-500',
                                        )}
                                    />
                                ))}
                            </div>
                            <div className="grid grid-cols-3 gap-3">
                                <StatCard
                                    label="Length"
                                    value={password.length}
                                    icon={Shield01Icon}
                                />
                                <StatCard label="Unique" value={unique} icon={Shield01Icon} />
                                <StatCard
                                    label="Entropy"
                                    value={`${entropy} bits`}
                                    icon={Shield01Icon}
                                />
                            </div>
                        </div>
                        <ul className="sec-cascade divide-y divide-slate-100 rounded-xl border border-slate-200 text-sm dark:divide-white/10 dark:border-white/10">
                            {checks.map(([label, ok]) => (
                                <li key={label} className="flex items-center gap-3 px-4 py-2.5">
                                    <HugeiconsIcon
                                        key={String(ok)}
                                        icon={ok ? Tick02Icon : Cancel01Icon}
                                        size={16}
                                        className={
                                            ok
                                                ? 'sec-pop text-brand-600 dark:text-brand-400'
                                                : 'sec-pop text-rose-500 dark:text-rose-400'
                                        }
                                    />
                                    <span className="flex-1">{label}</span>
                                    <span className="sr-only">{ok ? 'Pass' : 'Fail'}</span>
                                </li>
                            ))}
                        </ul>
                    </div>
                )}
            </Motion>
        </Card>
    );
}

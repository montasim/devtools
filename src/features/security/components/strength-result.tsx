import {
    AlertCircleIcon,
    Cancel01Icon,
    CheckmarkCircle02Icon,
    Shield01Icon,
    Tick02Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import type { ChatViewProps } from '@/features/ai/workspace/chat-views';
import { StatCard, SuccessBanner } from '@/features/json/components/result/stat-card';
import { cn } from '@/lib/utils';

import type { analysePassword } from '../checks';
import { ChatFrame } from './chat-frame';

export type Analysis = Omit<ReturnType<typeof analysePassword>, 'checks'> & {
    checks: readonly (readonly [string, boolean])[];
};

/** The verdict, the meter, the numbers and every check (the strength page and the chat). */
export function StrengthResult({ analysis, length }: { analysis: Analysis; length: number }) {
    const { strength, unique, checks, passed, entropy, weak } = analysis;
    return (
        <div className="@container">
            <div
                aria-live="polite"
                className="grid items-start gap-4 p-4 @3xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"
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
                        <StatCard label="Length" value={length} icon={Shield01Icon} />
                        <StatCard label="Unique" value={unique} icon={Shield01Icon} />
                        <StatCard label="Entropy" value={`${entropy} bits`} icon={Shield01Icon} />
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
        </div>
    );
}

/** Chat: the strength endpoint's analysis (never the password), or the leaked list's answer. */
export default function StrengthChatView({
    data,
}: ChatViewProps<(Analysis & { length: number }) | boolean>) {
    if (typeof data === 'boolean')
        return (
            <SuccessBanner
                title={data ? 'Found in leaked passwords' : 'Not in the leaked list'}
                body={
                    data
                        ? 'It is one of the 100,000 most common leaked passwords: never use it.'
                        : 'It isn’t one of the 100,000 most common leaked passwords.'
                }
                icon={data ? AlertCircleIcon : CheckmarkCircle02Icon}
                tone={data ? 'rose' : 'brand'}
            />
        );
    return (
        <ChatFrame>
            <StrengthResult analysis={data} length={data.length} />
        </ChatFrame>
    );
}

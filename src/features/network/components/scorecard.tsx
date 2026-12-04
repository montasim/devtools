import { HugeiconsIcon } from '@hugeicons/react';

import { CopyChip } from '@/features/json/components/result/cards-view';
import { cn } from '@/lib/utils';

import { type Finding, grade } from '../headers';
import { MARK } from './facts';

const GRADE_TONE: Record<string, string> = {
    A: 'bg-brand-600 text-white',
    B: 'bg-brand-500 text-white',
    C: 'bg-amber-500 text-white',
    D: 'bg-orange-500 text-white',
    F: 'bg-rose-600 text-white',
};

/** Response headers scored: a grade, a tile per check, and the lines that fix the rest. */
export function Scorecard({
    findings,
    noun = 'security checks',
    fixTitle = 'Add these headers',
}: {
    findings: Finding[];
    /** What the checks are: "security checks", "policy checks". */
    noun?: string;
    /** The fix snippet's heading. */
    fixTitle?: string;
}) {
    const passed = findings.filter((f) => f.level === 'good').length;
    const letter = grade(findings);
    const fixes = findings.map((f) => f.fix).filter((f): f is string => !!f);
    const snippet = fixes.join('\n\n');
    return (
        <section
            aria-label="Security check"
            className="border-b border-slate-200 dark:border-white/10"
        >
            <div className="flex items-center gap-3 px-4 pt-3 pb-2.5">
                <span
                    className={cn(
                        'grid size-9 shrink-0 place-items-center rounded-lg text-lg font-bold',
                        GRADE_TONE[letter],
                    )}
                    aria-label={`Grade ${letter}`}
                >
                    {letter}
                </span>
                <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        {passed} of {findings.length} {noun} pass
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                        {fixes.length
                            ? `${fixes.length} to fix: the lines below do it.`
                            : 'Nothing to fix.'}{' '}
                        Hover a check for why it matters.
                    </p>
                </div>
            </div>
            <ul className="sec-cascade grid grid-cols-2 gap-1.5 px-4 pb-3 sm:grid-cols-3">
                {findings.map((f) => (
                    <li
                        key={f.title}
                        title={`${f.title}: ${f.detail}`}
                        className="sec-row flex min-w-0 items-start gap-2 rounded-lg border border-slate-200 px-2.5 py-2 dark:border-white/10"
                    >
                        <HugeiconsIcon
                            icon={MARK[f.level].icon}
                            size={15}
                            className={cn('mt-px shrink-0', MARK[f.level].tone)}
                        />
                        <span className="min-w-0">
                            <span className="block truncate text-xs font-medium text-slate-900 dark:text-white">
                                {f.tile ?? f.title}
                            </span>
                            <span
                                className={cn(
                                    'block truncate font-mono text-[11px]',
                                    f.level === 'good'
                                        ? 'text-slate-500 dark:text-slate-400'
                                        : MARK[f.level].tone,
                                )}
                            >
                                {f.status ?? f.detail}
                            </span>
                        </span>
                    </li>
                ))}
            </ul>
            {fixes.length > 0 && (
                <div className="mx-4 mb-3 overflow-hidden rounded-lg border border-slate-200 dark:border-white/10">
                    <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-50 py-1 pr-1 pl-3 dark:border-white/10 dark:bg-zinc-800/60">
                        <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                            {fixTitle}
                        </span>
                        <span className="ml-auto">
                            <CopyChip text={snippet} what="the fixes" iconOnly />
                        </span>
                    </div>
                    <pre className="overflow-x-auto px-3 py-2.5 font-mono text-xs leading-relaxed">
                        {snippet.split('\n').map((line, i) => (
                            <span
                                key={i}
                                className={cn(
                                    'block',
                                    line.startsWith('#')
                                        ? 'text-slate-400 dark:text-slate-500'
                                        : 'text-slate-900 dark:text-white',
                                )}
                            >
                                {line || ' '}
                            </span>
                        ))}
                    </pre>
                </div>
            )}
        </section>
    );
}

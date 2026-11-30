import { useMemo } from 'react';

import { cn } from '@/lib/utils';

import { highlight, type Language } from '../../engine';

const GUTTER =
    'w-11 shrink-0 select-none border-r border-slate-100 bg-slate-50 dark:border-white/5 dark:bg-[#1d1d20]';

interface CodeViewProps {
    text: string;
    language: Language;
    /** Wrap long lines. */
    wrap: boolean;
    /**
     * Show the line-number gutter. Defaults to `!wrap`; results that always wrap (Minify, Escape…)
     * keep their numbers until the user turns "Wrap lines" on, as in the prototype.
     */
    numbers?: boolean;
}

/** Read-only, coloured, line-numbered code. Each line is its own row so numbers stay aligned. */
export function CodeView({ text, language, wrap, numbers = !wrap }: CodeViewProps) {
    const lines = useMemo(() => highlight(text, language).split('\n'), [text, language]);
    return (
        <div
            className={cn(
                'relative min-h-full font-mono text-[13px] leading-6',
                !wrap && 'min-w-max',
            )}
        >
            {numbers && (
                <div
                    aria-hidden
                    className={cn('pointer-events-none absolute inset-y-0 left-0', GUTTER)}
                />
            )}
            <div className="relative py-3">
                {lines.map((html, i) => (
                    <div key={i} className="flex">
                        {numbers && (
                            <span
                                aria-hidden
                                className={cn(
                                    'sticky left-0 pr-2 text-right text-xs leading-6 text-slate-400 dark:text-slate-500',
                                    GUTTER,
                                )}
                            >
                                {i + 1}
                            </span>
                        )}
                        {/* `highlight` escapes the text before adding colour spans */}
                        <span
                            className={cn(
                                'min-w-0 flex-1 px-3',
                                wrap
                                    ? 'whitespace-pre-wrap [overflow-wrap:anywhere]'
                                    : 'whitespace-pre',
                            )}
                            dangerouslySetInnerHTML={{ __html: html || ' ' }}
                        />
                    </div>
                ))}
            </div>
        </div>
    );
}

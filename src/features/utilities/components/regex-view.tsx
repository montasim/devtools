import { useMemo } from 'react';

import { ChatFrame } from '@/features/ai/workspace/chat-views/data-frame';
import type { ChatViewProps } from '@/features/ai/workspace/chat-views/types';
import { CopyChip } from '@/features/json/components/result/cards-view';
import { cn } from '@/lib/utils';

import type { RegexMatch } from '../regex';
import { Section } from './kit';

/** Marks drawn in the text; past this the list still counts every match. */
const MARK_LIMIT = 1000;

/** The text with its matches marked, the replaced text, and each match with its groups. */
export function RegexMatches({
    text: t,
    matches,
    replaced,
}: {
    text: string;
    matches: RegexMatch[];
    replaced: string | null;
}) {
    // The text with every match marked (alternating tones so neighbours stay apart)
    const marked = useMemo(() => {
        const parts: React.ReactNode[] = [];
        let at = 0;
        matches.slice(0, MARK_LIMIT).forEach((m, i) => {
            if (m.index < at) return;
            parts.push(t.slice(at, m.index));
            parts.push(
                <mark
                    key={i}
                    title={`Match ${i + 1}`}
                    className={cn(
                        'rounded-sm px-px',
                        i % 2
                            ? 'bg-sky-100 text-sky-900 dark:bg-sky-500/25 dark:text-sky-100'
                            : 'bg-brand-100 text-brand-900 dark:bg-brand-500/25 dark:text-brand-100',
                        !m.text && 'border-l-2 border-brand-500 bg-transparent px-0',
                    )}
                >
                    {m.text}
                </mark>,
            );
            at = m.index + m.text.length;
        });
        parts.push(t.slice(at));
        return parts;
    }, [matches, t]);

    return (
        <>
            <Section title="In the text">
                <p className="ws-scroll max-h-72 overflow-y-auto p-4 font-mono text-sm leading-relaxed break-words whitespace-pre-wrap">
                    {marked}
                </p>
            </Section>
            {replaced !== null && (
                <Section
                    title="Replaced"
                    actions={<CopyChip text={replaced} what="replaced text" iconOnly />}
                >
                    <p className="ws-scroll max-h-56 overflow-y-auto p-4 font-mono text-sm leading-relaxed break-words whitespace-pre-wrap">
                        {replaced}
                    </p>
                </Section>
            )}
            <Section title={matches.length ? 'Each match' : 'No matches'}>
                {matches.length ? (
                    <ul className="sec-cascade divide-y divide-slate-100 dark:divide-white/5">
                        {matches.slice(0, 200).map((m, i) => (
                            <li
                                key={`${m.index}:${i}`}
                                className="sec-row flex items-start gap-3 px-4 py-2.5 text-sm"
                            >
                                <span className="w-10 shrink-0 text-xs text-slate-400 tabular-nums">
                                    #{i + 1}
                                </span>
                                <div className="min-w-0 flex-1">
                                    <p className="font-mono break-all text-slate-900 dark:text-white">
                                        {m.text || <span className="text-slate-400">(empty)</span>}
                                    </p>
                                    {m.groups.length > 0 && (
                                        <p className="mt-1 flex flex-wrap gap-1.5">
                                            {m.groups.map((g) => (
                                                <span
                                                    key={g.name}
                                                    className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-600 dark:bg-white/10 dark:text-slate-300"
                                                >
                                                    {g.name}: {g.value ?? '—'}
                                                </span>
                                            ))}
                                        </p>
                                    )}
                                </div>
                                <span className="shrink-0 text-xs text-slate-400 tabular-nums">
                                    at {m.index}
                                </span>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <p className="px-4 py-6 text-sm text-slate-500 dark:text-slate-400">
                        The pattern compiles but finds nothing. Try the i flag, or a shorter
                        pattern.
                    </p>
                )}
                {matches.length > 200 && (
                    <p className="px-4 py-3 text-xs text-slate-500">
                        The first 200 of {matches.length.toLocaleString('en-US')} are listed; Copy
                        and Download have them all.
                    </p>
                )}
            </Section>
        </>
    );
}

/** The AI Workspace chat's view of a regex test: the same marked text and matches as its page. */
export default function RegexChatView({
    data,
    input,
}: ChatViewProps<{ matches: RegexMatch[]; replaced?: string }>) {
    return (
        <ChatFrame>
            <RegexMatches
                text={input ?? ''}
                matches={data.matches}
                replaced={data.replaced ?? null}
            />
        </ChatFrame>
    );
}

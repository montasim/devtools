import { AlertCircleIcon, CheckmarkCircle02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useDeferredValue, useEffect, useMemo } from 'react';

import type { TaskId } from '@/features/json/tasks/registry';
import { ResultActions } from '@/features/security/components/security-results';
import { Empty, Motion, Panel, SPLIT, TextPane } from '@/features/security/components/security-ui';
import type { Operation } from '@/features/security/components/security-workspace';
import { useCopy } from '@/hooks/use-copy';
import { cn } from '@/lib/utils';

import { usePreference } from '../preferences';
import {
    findSpam,
    SPAM_CATEGORIES,
    SPAM_WORDS,
    type SpamRisk,
    type SpamWord,
    spamRisk,
} from '../spam';
import { GroupedReference, type RefGroup } from './reference-page';

const SAMPLE = `Subject: ACT NOW — you've been selected!

Dear friend,

Congratulations! You are a winner. Click here to claim your 100% free gift card.
This is a limited time offer with no credit check and no obligation.
Earn extra cash from home — risk-free. Order now before it expires!`;

const RISK: Record<SpamRisk, { title: string; body: string; tone: string }> = {
    none: {
        title: 'No trigger words found',
        body: 'Nothing in the list. Filters also weigh links, images and sender reputation.',
        tone: 'border-brand-200 bg-brand-50 text-brand-800 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-200',
    },
    low: {
        title: 'Low risk',
        body: 'A few triggers. Usually fine, but rewording them is cheap.',
        tone: 'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-200',
    },
    medium: {
        title: 'Medium risk',
        body: 'Enough triggers to raise a spam score. Reword the highlighted phrases.',
        tone: 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200',
    },
    high: {
        title: 'High risk',
        body: 'Many triggers, close together: this is likely to land in spam.',
        tone: 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200',
    },
};

/** Check: paste copy, see the triggers highlighted in place and listed by category. */
function SpamCheck({ operation }: { operation: Operation }) {
    const [text, setText] = usePreference('spam.text', '');
    const deferred = useDeferredValue(text);
    const hits = useMemo(() => findSpam(deferred), [deferred]);
    const risk = deferred.trim() ? spamRisk(hits, deferred) : null;
    const words = useMemo(() => {
        const out = new Map<string, { word: string; category: string; count: number }>();
        for (const h of hits) {
            const seen = out.get(h.word);
            if (seen) seen.count++;
            else out.set(h.word, { word: h.word, category: h.category, count: 1 });
        }
        return [...out.values()].sort((a, b) => b.count - a.count || a.word.localeCompare(b.word));
    }, [hits]);

    const { publish } = operation;
    useEffect(() => {
        publish(
            risk
                ? {
                      cards: [
                          { label: 'Risk', text: RISK[risk].title },
                          ...words.map((w) => ({
                              label: w.word,
                              text: `${w.count}×`,
                              detail: w.category,
                          })),
                      ],
                      text: [
                          `Spam risk: ${RISK[risk].title}`,
                          ...words.map((w) => `${w.word} (${w.category}) × ${w.count}`),
                      ].join('\n'),
                  }
                : undefined,
        );
    }, [publish, risk, words]);

    // The text with each trigger marked
    const marked = useMemo(() => {
        const parts: React.ReactNode[] = [];
        let at = 0;
        hits.forEach((h, i) => {
            parts.push(deferred.slice(at, h.start));
            parts.push(
                <mark
                    key={i}
                    title={h.category}
                    className="rounded-sm bg-amber-100 px-0.5 text-amber-900 dark:bg-amber-500/25 dark:text-amber-100"
                >
                    {deferred.slice(h.start, h.end)}
                </mark>,
            );
            at = h.end;
        });
        parts.push(deferred.slice(at));
        return parts;
    }, [deferred, hits]);

    return (
        <div data-enter-group className={SPLIT}>
            <TextPane
                title="Your copy"
                text={text}
                setText={setText}
                placeholder="Paste a subject line or an email, newsletter or ad"
                sample={() => setText(SAMPLE)}
                onFileDrop={(file) => void file.text().then(setText)}
            />
            <Panel
                fill
                title="Spam check"
                actions={risk && <ResultActions operation={operation} filename="spam-check.txt" />}
            >
                <Motion motionKey={risk ?? 'empty'} className="flex min-h-0 flex-1 flex-col">
                    {!risk ? (
                        <Empty
                            task="spam-check"
                            title="Trigger words will be highlighted here"
                            onSample={() => setText(SAMPLE)}
                        >
                            Paste your copy on the left. It is checked against {SPAM_WORDS.length}{' '}
                            phrases that spam filters watch for, in your browser.
                        </Empty>
                    ) : (
                        <div className="grid gap-4 p-4">
                            <div
                                className={cn(
                                    'flex items-start gap-3 rounded-xl border p-4 text-sm',
                                    RISK[risk].tone,
                                )}
                            >
                                <HugeiconsIcon
                                    icon={risk === 'none' ? CheckmarkCircle02Icon : AlertCircleIcon}
                                    size={18}
                                    className="mt-0.5 shrink-0"
                                />
                                <div>
                                    <p className="font-semibold">
                                        {RISK[risk].title}
                                        {hits.length > 0 &&
                                            ` · ${words.length} trigger${words.length === 1 ? '' : 's'}, ${hits.length} time${hits.length === 1 ? '' : 's'}`}
                                    </p>
                                    <p className="mt-0.5 opacity-90">{RISK[risk].body}</p>
                                </div>
                            </div>
                            {hits.length > 0 && (
                                <>
                                    <section className="grid gap-2">
                                        <h3 className="text-xs font-semibold tracking-wide text-slate-600 uppercase dark:text-slate-300">
                                            In your copy
                                        </h3>
                                        <p className="rounded-lg border border-slate-200 p-3 text-sm leading-relaxed whitespace-pre-wrap dark:border-white/10">
                                            {marked}
                                        </p>
                                    </section>
                                    <section className="grid gap-2">
                                        <h3 className="text-xs font-semibold tracking-wide text-slate-600 uppercase dark:text-slate-300">
                                            Triggers
                                        </h3>
                                        <ul className="sec-cascade divide-y divide-slate-100 overflow-hidden rounded-lg border border-slate-200 dark:divide-white/5 dark:border-white/10">
                                            {words.map((w) => (
                                                <li
                                                    key={w.word}
                                                    className="sec-row flex items-center gap-3 px-3 py-2 text-sm"
                                                >
                                                    <span className="min-w-0 flex-1 truncate font-medium">
                                                        {w.word}
                                                    </span>
                                                    <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600 dark:bg-white/10 dark:text-slate-300">
                                                        {w.category}
                                                    </span>
                                                    <span className="w-8 shrink-0 text-right text-xs text-slate-500 tabular-nums">
                                                        ×{w.count}
                                                    </span>
                                                </li>
                                            ))}
                                        </ul>
                                    </section>
                                </>
                            )}
                        </div>
                    )}
                </Motion>
            </Panel>
        </div>
    );
}

/* ---------------------------------------------------------------------------------------------- */

const GROUPS: RefGroup[] = SPAM_CATEGORIES.map((c) => ({ value: c, label: c }));
const groupOf = (w: SpamWord) => w.category;
const matches = (w: SpamWord, q: string) => w.word.toLowerCase().includes(q);
const card = (w: SpamWord) => ({ label: w.word, text: w.category });

/** One phrase as a chip: click to copy it. */
function WordChip({ word }: { word: string }) {
    const { copy, copied } = useCopy();
    return (
        <button
            type="button"
            title="Copy"
            onClick={() => void copy(word, `“${word}”`)}
            className={cn(
                'rounded-lg border px-2.5 py-1 text-sm transition-colors',
                copied
                    ? 'border-brand-300 bg-brand-50 text-brand-700 dark:border-brand-500/40 dark:bg-brand-500/10 dark:text-brand-300'
                    : 'border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50 dark:border-white/10 dark:text-slate-200 dark:hover:bg-white/5',
            )}
        >
            {word}
        </button>
    );
}

/** Browse: every phrase in the list, by category. */
function SpamBrowse({ operation }: { operation: Operation }) {
    return (
        <GroupedReference
            label="Spam trigger words"
            noun="phrases"
            items={SPAM_WORDS}
            groups={GROUPS}
            groupOf={groupOf}
            matches={matches}
            placeholder="Search a word or phrase, e.g. free or act now"
            operation={operation}
            filename="spam-words.txt"
            card={card}
        >
            {(items) => (
                <div className="sec-cascade flex flex-wrap gap-2 p-4">
                    {items.map((w) => (
                        <WordChip key={`${w.category}:${w.word}`} word={w.word} />
                    ))}
                </div>
            )}
        </GroupedReference>
    );
}

export default function SpamWords({ task, operation }: { task: TaskId; operation: Operation }) {
    return task === 'spam-browse' ? (
        <SpamBrowse operation={operation} />
    ) : (
        <SpamCheck operation={operation} />
    );
}

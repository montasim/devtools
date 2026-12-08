import { RegexIcon, SearchReplaceIcon } from '@hugeicons/core-free-icons';
import { useDeferredValue, useEffect, useMemo } from 'react';
import { Checkbox } from '@/components/ui/checkbox';

import { CopyChip } from '@/features/json/components/result/cards-view';
import type { TaskId } from '@/features/json/tasks/registry';
import { ResultActions, ToolError } from '@/features/security/components/security-results';
import { Empty, Motion, Panel, SPLIT, TextPane } from '@/features/security/components/security-ui';
import type { Operation } from '@/features/security/components/security-workspace';
import { cn } from '@/lib/utils';

import { usePreference } from '../preferences';
import { escapeRegex, escapeRows, matchRegex, replaceRegex } from '../regex';
import { Chips, Section, TextBox, ValueRows } from './kit';

const FLAGS = [
    { value: 'g', label: 'g', title: 'Global: find every match, not just the first' },
    { value: 'i', label: 'i', title: 'Ignore case' },
    { value: 'm', label: 'm', title: 'Multiline: ^ and $ match at each line' },
    { value: 's', label: 's', title: 'Dot all: . also matches a line break' },
    { value: 'u', label: 'u', title: 'Unicode: \\p{…} classes and full code points' },
    { value: 'y', label: 'y', title: 'Sticky: match only from lastIndex' },
] as const;
/** Marks drawn in the text; past this the list still counts every match. */
const MARK_LIMIT = 1000;

function RegexTest({ operation }: { operation: Operation }) {
    const [pattern, setPattern] = usePreference('regex.pattern', '');
    const [flags, setFlags] = usePreference('regex.flags', 'g');
    const [replace, setReplace] = usePreference('regex.replace', '');
    const [text, setText] = usePreference('regex.text', '');
    const [literal, setLiteral] = usePreference('regex.literal', false);
    const [deleteMatches, setDeleteMatches] = usePreference('regex.deleteMatches', false);
    const query = useDeferredValue(pattern);
    const p = literal ? escapeRegex(query) : query;
    const t = useDeferredValue(text);
    const { matches, error } = useMemo(
        () => (p ? matchRegex(p, flags, t) : { matches: [], error: '' }),
        [flags, p, t],
    );
    const replaced = useMemo(() => {
        if (!p || error || (!replace && !deleteMatches)) return null;
        return replaceRegex(p, flags, t, deleteMatches ? '' : replace, literal);
    }, [deleteMatches, error, flags, literal, p, replace, t]);

    const { publish } = operation;
    useEffect(() => {
        publish(
            p && !error && t
                ? {
                      cards: [
                          { label: 'Pattern', text: `/${p}/${flags}` },
                          ...matches.slice(0, 500).map((m, i) => ({
                              label: `Match ${i + 1} at ${m.index}`,
                              text: m.text,
                              ...(m.groups.length && {
                                  detail: m.groups
                                      .map((g) => `${g.name}: ${g.value ?? '—'}`)
                                      .join(' · '),
                              }),
                          })),
                          ...(replaced !== null ? [{ label: 'Replaced', text: replaced }] : []),
                      ],
                      text: [
                          `/${p}/${flags}`,
                          ...matches.map((m) => m.text),
                          ...(replaced !== null ? ['', replaced] : []),
                      ].join('\n'),
                  }
                : undefined,
        );
    }, [error, flags, matches, p, publish, replaced, t]);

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

    const toggle = (f: string) =>
        setFlags(
            FLAGS.map((x) => x.value)
                .filter((x) => (x === f ? !flags.includes(x) : flags.includes(x)))
                .join(''),
        );

    return (
        <div data-enter-group className={SPLIT}>
            <div data-guide="regex-text" className="flex min-h-0 min-w-0 flex-col">
                <TextPane
                    title="Test text"
                    text={text}
                    setText={setText}
                    placeholder="The text to search"
                    onFileDrop={(file) => void file.text().then(setText)}
                    settings={
                        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                            <div
                                data-guide="regex-pattern"
                                className="flex min-w-0 flex-wrap items-center gap-2"
                            >
                                <TextBox
                                    label={literal ? 'Find text' : 'Pattern'}
                                    icon={RegexIcon}
                                    value={pattern}
                                    onChange={setPattern}
                                    placeholder={literal ? 'Text to find' : 'e.g. \d{3}-\d{4}'}
                                    mono
                                    invalid={error ? 'Invalid' : undefined}
                                    className="min-w-36 flex-1 sm:max-w-none"
                                />
                                <div
                                    role="group"
                                    aria-label="Flags"
                                    data-guide="regex-flags"
                                    className="flex items-center gap-1"
                                >
                                    {FLAGS.map((f) => (
                                        <button
                                            key={f.value}
                                            type="button"
                                            title={f.title}
                                            aria-pressed={flags.includes(f.value)}
                                            onClick={() => toggle(f.value)}
                                            className="size-8 rounded-lg border border-slate-200 font-mono text-sm text-slate-500 hover:bg-slate-50 aria-pressed:border-brand-300 aria-pressed:bg-brand-50 aria-pressed:text-brand-700 dark:border-white/10 dark:hover:bg-white/5 dark:aria-pressed:border-brand-500/40 dark:aria-pressed:bg-brand-500/10 dark:aria-pressed:text-brand-300"
                                        >
                                            {f.label}
                                        </button>
                                    ))}
                                </div>
                            </div>
                            <label className="flex items-center gap-1.5 text-xs">
                                <Checkbox
                                    checked={literal}
                                    onCheckedChange={(value) => setLiteral(value === true)}
                                />
                                Plain text
                            </label>
                            <div
                                data-guide="regex-replace"
                                className="flex min-w-36 flex-1 flex-wrap items-center gap-2"
                            >
                                <TextBox
                                    label="Replace with"
                                    icon={SearchReplaceIcon}
                                    value={deleteMatches ? '' : replace}
                                    onChange={setReplace}
                                    placeholder="Replace with (optional): $1, $<name>, $&"
                                    mono
                                    className="min-w-36 flex-1 sm:max-w-none"
                                />
                                <label className="flex items-center gap-1.5 text-xs">
                                    <Checkbox
                                        checked={deleteMatches}
                                        onCheckedChange={(value) =>
                                            setDeleteMatches(value === true)
                                        }
                                    />
                                    Delete matches
                                </label>
                            </div>
                        </div>
                    }
                />
            </div>
            <Panel
                fill
                guide="regex-matches"
                title="Matches"
                actions={
                    p && !error && t ? (
                        <>
                            <span className="text-xs text-slate-500 tabular-nums">
                                {matches.length.toLocaleString('en-US')} match
                                {matches.length === 1 ? '' : 'es'}
                            </span>
                            <ResultActions operation={operation} filename="matches.txt" />
                        </>
                    ) : undefined
                }
            >
                <Motion
                    motionKey={error ? 'error' : p && t ? 'ok' : 'empty'}
                    className="flex min-h-0 flex-1 flex-col"
                >
                    {error ? (
                        <div className="p-4">
                            <ToolError message={`This pattern doesn’t compile: ${error}`} />
                        </div>
                    ) : !p || !t ? (
                        <Empty
                            task="regex-test"
                            title={
                                t
                                    ? literal
                                        ? 'Enter the text to find'
                                        : 'Enter a pattern'
                                    : 'Add text to search'
                            }
                        >
                            {t
                                ? `Fill in ${literal ? 'Find text' : 'Pattern'} above the editor. Matches update automatically.`
                                : 'Type or paste the text you want to search. Add a pattern above the editor to see matches.'}
                        </Empty>
                    ) : (
                        <>
                            <Section title="In the text">
                                <p className="ws-scroll max-h-72 overflow-y-auto p-4 font-mono text-sm leading-relaxed break-words whitespace-pre-wrap">
                                    {marked}
                                </p>
                            </Section>
                            {replaced !== null && (
                                <Section
                                    title="Replaced"
                                    actions={
                                        <CopyChip text={replaced} what="replaced text" iconOnly />
                                    }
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
                                                        {m.text || (
                                                            <span className="text-slate-400">
                                                                (empty)
                                                            </span>
                                                        )}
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
                                        The pattern compiles but finds nothing. Try the i flag, or a
                                        shorter pattern.
                                    </p>
                                )}
                                {matches.length > 200 && (
                                    <p className="px-4 py-3 text-xs text-slate-500">
                                        The first 200 of {matches.length.toLocaleString('en-US')}{' '}
                                        are listed; Copy and Download have them all.
                                    </p>
                                )}
                            </Section>
                        </>
                    )}
                </Motion>
            </Panel>
        </div>
    );
}

/* ---------------------------------------------------------------------------------------------- */

function RegexEscape({ operation }: { operation: Operation }) {
    const [text, setText] = usePreference('regex.escape.text', '');
    const [mode, setMode] = usePreference<'escape' | 'unescape'>('regex.escape.mode', 'escape');
    const rows = useMemo(() => escapeRows(text, mode), [mode, text]);

    const { publish } = operation;
    useEffect(() => {
        publish(
            rows.length
                ? {
                      cards: rows.map((r) => ({
                          label: r.label,
                          text: r.value,
                          ...(r.detail && { detail: r.detail }),
                      })),
                      text: rows[0].value,
                  }
                : undefined,
        );
    }, [publish, rows]);

    return (
        <div data-enter-group className={SPLIT}>
            <TextPane
                title={mode === 'escape' ? 'Text' : 'Escaped pattern'}
                text={text}
                setText={setText}
                placeholder={
                    mode === 'escape'
                        ? 'Text to find exactly, e.g. $9.99 (VAT)'
                        : String.raw`e.g. \$9\.99 \(VAT\)`
                }
            />
            <Panel
                fill
                title={mode === 'escape' ? 'Escaped' : 'Unescaped'}
                actions={
                    <Chips
                        label="Direction"
                        value={mode}
                        onChange={setMode}
                        items={[
                            { value: 'escape', label: 'Escape' },
                            { value: 'unescape', label: 'Unescape' },
                        ]}
                    />
                }
            >
                <Motion
                    motionKey={rows.length ? 'ok' : 'empty'}
                    className="flex min-h-0 flex-1 flex-col"
                >
                    {rows.length ? (
                        <ValueRows rows={rows} />
                    ) : (
                        <Empty task="regex-escape" title="The escaped pattern will appear here">
                            Type text on the left: every character with a meaning in a pattern (. *
                            + ? $ ( ) [ ] {'{ }'} | \ ^) gets a backslash, so it matches literally.
                        </Empty>
                    )}
                </Motion>
            </Panel>
        </div>
    );
}

export default function Regex({ task, operation }: { task: TaskId; operation: Operation }) {
    return task === 'regex-escape' ? (
        <RegexEscape operation={operation} />
    ) : (
        <RegexTest operation={operation} />
    );
}

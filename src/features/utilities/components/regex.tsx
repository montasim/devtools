import { RegexIcon, SearchReplaceIcon } from '@hugeicons/core-free-icons';
import { useDeferredValue, useEffect, useMemo } from 'react';
import { Checkbox } from '@/components/ui/checkbox';

import type { TaskId } from '@/features/json/tasks/registry';
import { useHandedInput } from '@/features/library/paste-input';
import { ResultActions, ToolError } from '@/features/security/components/security-results';
import { Empty, Motion, Panel, SPLIT, TextPane } from '@/features/security/components/security-ui';
import type { Operation } from '@/features/security/components/security-workspace';

import { usePreference } from '../preferences';
import { escapeRegex, escapeRows, explainRegex, matchRegex, replaceRegex } from '../regex';
import { Chips, Section, TextBox, ValueRows } from './kit';
import { SplitMode, StatusNote } from '@/features/security/components/split-mode';
import { StatusSpacer } from '@/components/workspace/mode';
import { RegexMatches } from './regex-view';

const FLAGS = [
    { value: 'g', label: 'g', title: 'Global: find every match, not just the first' },
    { value: 'i', label: 'i', title: 'Ignore case' },
    { value: 'm', label: 'm', title: 'Multiline: ^ and $ match at each line' },
    { value: 's', label: 's', title: 'Dot all: . also matches a line break' },
    { value: 'u', label: 'u', title: 'Unicode: \\p{…} classes and full code points' },
    { value: 'y', label: 'y', title: 'Sticky: match only from lastIndex' },
] as const;

/** Matches and how long the search took, for the status bar. */
function timedMatch(pattern: string, flags: string, text: string) {
    const start = performance.now();
    const found = pattern ? matchRegex(pattern, flags, text) : { matches: [], error: '' };
    return { ...found, ms: performance.now() - start };
}

function RegexTest({ operation }: { operation: Operation }) {
    const [pattern, setPattern] = usePreference('regex.pattern', '');
    const [flags, setFlags] = usePreference('regex.flags', 'g');
    const [replace, setReplace] = usePreference('regex.replace', '');
    const [text, setText] = usePreference('regex.text', '');
    useHandedInput(operation.initialInput, text, setText);
    const [literal, setLiteral] = usePreference('regex.literal', false);
    const [deleteMatches, setDeleteMatches] = usePreference('regex.deleteMatches', false);
    const query = useDeferredValue(pattern);
    const p = literal ? escapeRegex(query) : query;
    const t = useDeferredValue(text);
    const { matches, error, ms } = useMemo(() => timedMatch(p, flags, t), [flags, p, t]);
    const explained = useMemo(() => (p && !error ? explainRegex(p) : []), [error, p]);
    const groups = matches[0]?.groups.length ?? 0;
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

    const toggle = (f: string) =>
        setFlags(
            FLAGS.map((x) => x.value)
                .filter((x) => (x === f ? !flags.includes(x) : flags.includes(x)))
                .join(''),
        );

    return (
        <SplitMode
            options={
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
                            placeholder={literal ? 'Text to find' : 'e.g. \\d{3}-\\d{4}'}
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
                                onCheckedChange={(value) => setDeleteMatches(value === true)}
                            />
                            Delete matches
                        </label>
                    </div>
                </div>
            }
            status={
                <>
                    {error ? (
                        <StatusNote tone="err">The pattern doesn’t compile</StatusNote>
                    ) : p && t ? (
                        <StatusNote tone="ok">
                            {matches.length.toLocaleString('en-US')}{' '}
                            {matches.length === 1 ? 'match' : 'matches'}
                        </StatusNote>
                    ) : (
                        <StatusNote>{t ? 'Enter a pattern' : 'Add text to search'}</StatusNote>
                    )}
                    {p && t && !error && (
                        <span>
                            {groups} {groups === 1 ? 'group' : 'groups'}
                        </span>
                    )}
                    <StatusSpacer />
                    {p && t && !error && <span>{ms.toFixed(1)} ms</span>}
                </>
            }
        >
            <div data-guide="regex-text" className="flex min-h-0 min-w-0 flex-col">
                <TextPane
                    title="Test text"
                    text={text}
                    setText={setText}
                    placeholder="The text to search"
                    onFileDrop={(file) => void file.text().then(setText)}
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
                                ? `Fill in ${literal ? 'Find text' : 'Pattern'} in the bar above. Matches update automatically.`
                                : 'Type or paste the text you want to search. Add a pattern in the bar above to see matches.'}
                        </Empty>
                    ) : (
                        <>
                            <RegexMatches text={t} matches={matches} replaced={replaced} />
                            {!literal && explained.length > 0 && (
                                <Section title="Explanation">
                                    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 p-4 text-sm">
                                        {explained.map((part, i) => (
                                            <div key={i} className="contents">
                                                <dt className="font-mono text-brand">
                                                    {part.token}
                                                </dt>
                                                <dd className="m-0 text-subtle">{part.meaning}</dd>
                                            </div>
                                        ))}
                                    </dl>
                                </Section>
                            )}
                        </>
                    )}
                </Motion>
            </Panel>
        </SplitMode>
    );
}

/* ---------------------------------------------------------------------------------------------- */

function RegexEscape({ operation }: { operation: Operation }) {
    const [text, setText] = usePreference('regex.escape.text', '');
    useHandedInput(operation.initialInput, text, setText);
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

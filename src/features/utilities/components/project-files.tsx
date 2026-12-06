import { Calendar03Icon, Search01Icon, UserIcon } from '@hugeicons/core-free-icons';
import { useDeferredValue, useEffect, useMemo, useState } from 'react';

import { CodeView } from '@/features/json/components/result/code-view';
import { NoMatches } from '@/features/json/components/result/states';
import type { TaskId } from '@/features/json/tasks/registry';
import { ResultActions } from '@/features/security/components/security-results';
import { Empty, Motion, Panel, SPLIT } from '@/features/security/components/security-ui';
import type { Operation } from '@/features/security/components/security-workspace';
import { cn } from '@/lib/utils';

import { GITIGNORE_GROUPS, GITIGNORE_TEMPLATES, mergeGitignore } from '../gitignore';
import { LICENSE_IDS, LICENSES, licenseText, type LicenseId } from '../licenses';
import { usePreference } from '../preferences';
import { TextBox } from './kit';

type Props = { operation: Operation; task: TaskId };

export default function ProjectFiles(props: Props) {
    return props.task === 'license-generate' ? <License {...props} /> : <Gitignore {...props} />;
}

const HEAD =
    'border-b border-slate-200 px-4 py-2 text-xs text-slate-500 dark:border-white/10 dark:text-slate-400';

/** Pick stacks, systems and editors; their templates merge into one .gitignore. */
function Gitignore({ operation }: Props) {
    const [picked, setPicked] = usePreference<string[]>('gitignore.picked', []);
    const [query, setQuery] = useState('');
    const q = useDeferredValue(query.trim().toLowerCase());
    const shown = GITIGNORE_TEMPLATES.filter((g) => !q || g.name.toLowerCase().includes(q));
    const merged = useMemo(() => mergeGitignore(picked), [picked]);
    const names = picked.flatMap((id) => GITIGNORE_TEMPLATES.find((g) => g.id === id)?.name ?? []);
    const toggle = (id: string) =>
        setPicked(picked.includes(id) ? picked.filter((p) => p !== id) : [...picked, id]);

    const { publish } = operation;
    const title = names.join(', ');
    useEffect(() => {
        publish(
            merged.text
                ? {
                      cards: [{ label: '.gitignore', text: merged.text }],
                      text: merged.text,
                      file: '.gitignore',
                      title: `.gitignore · ${title}`,
                  }
                : undefined,
        );
    }, [merged.text, publish, title]);

    return (
        <div data-enter-group className={SPLIT}>
            <Panel
                fill
                flush
                title="Templates"
                actions={
                    picked.length > 0 && (
                        <button
                            type="button"
                            onClick={() => setPicked([])}
                            className="rounded-md px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/5 dark:hover:text-white"
                        >
                            Clear {picked.length}
                        </button>
                    )
                }
                settings={
                    <>
                        <TextBox
                            className="min-w-36 basis-auto"
                            label="Search templates"
                            icon={Search01Icon}
                            value={query}
                            onChange={setQuery}
                            placeholder="Search: node, python, macos, vs code…"
                        />
                    </>
                }
            >
                <div className="ws-scroll min-h-0 flex-1 overflow-y-auto">
                    {shown.length === 0 ? (
                        <NoMatches title={`No template matches “${query.trim()}”`}>
                            Try a language (python), a framework (next.js), a system (windows) or an
                            editor (vim).
                        </NoMatches>
                    ) : (
                        GITIGNORE_GROUPS.map((group) => {
                            const items = shown.filter((g) => g.group === group);
                            if (!items.length) return null;
                            return (
                                <fieldset key={group} className="px-4 pt-3 pb-2">
                                    <legend className="pt-3 text-xs font-semibold text-slate-500 uppercase dark:text-slate-400">
                                        {group}
                                    </legend>
                                    <div className="sec-cascade grid grid-cols-2 gap-1.5 pt-2 sm:grid-cols-3">
                                        {items.map((g) => {
                                            const on = picked.includes(g.id);
                                            return (
                                                <label
                                                    key={g.id}
                                                    className={cn(
                                                        'sec-row flex h-8 cursor-pointer items-center gap-2 rounded-lg border px-2.5 text-sm',
                                                        on
                                                            ? 'border-brand-300 bg-brand-50 text-brand-900 dark:border-brand-500/40 dark:bg-brand-500/10 dark:text-brand-100'
                                                            : 'border-slate-200 hover:bg-slate-50 dark:border-white/10 dark:hover:bg-white/5',
                                                    )}
                                                >
                                                    <input
                                                        type="checkbox"
                                                        data-slot="checkbox"
                                                        className="size-3.5 shrink-0"
                                                        checked={on}
                                                        onChange={() => toggle(g.id)}
                                                    />
                                                    <span className="truncate">{g.name}</span>
                                                </label>
                                            );
                                        })}
                                    </div>
                                </fieldset>
                            );
                        })
                    )}
                </div>
            </Panel>
            <Panel
                fill
                flush
                title={operation.result?.snapshot ? 'Saved .gitignore' : '.gitignore'}
                actions={
                    merged.text && (
                        <ResultActions
                            operation={operation}
                            copyLabel=".gitignore"
                            filename=".gitignore"
                        />
                    )
                }
            >
                <Motion
                    motionKey={merged.text ? 'ok' : 'empty'}
                    className="ws-scroll min-h-0 flex-1 overflow-auto"
                >
                    {!merged.text ? (
                        <Empty task="gitignore-generate" title="Your .gitignore will appear here">
                            Tick the languages, frameworks, systems and editors your project uses.
                            Their rules are merged, each under its own heading, with repeats left
                            out.
                        </Empty>
                    ) : (
                        <>
                            <p className={HEAD}>
                                {names.length} template{names.length > 1 ? 's' : ''}
                                {merged.dropped > 0 &&
                                    ` · ${merged.dropped} repeated rule${merged.dropped > 1 ? 's' : ''} left out`}
                            </p>
                            <div className="sec-swap px-1">
                                <CodeView
                                    text={merged.text.trimEnd()}
                                    language="text"
                                    wrap={false}
                                />
                            </div>
                        </>
                    )}
                </Motion>
            </Panel>
        </div>
    );
}

/** A license file: pick one (each says when to), fill the year and the holder. */
function License({ operation }: Props) {
    const [id, setId] = usePreference<LicenseId>('license.id', 'MIT');
    const [year, setYear] = usePreference('license.year', '');
    const [name, setName] = usePreference('license.name', '');
    const info = LICENSES[id] ?? LICENSES.MIT;
    const text = useMemo(() => licenseText(info.id, year, name), [info.id, year, name]);
    const yearError =
        year.trim() && !/^\d{4}(\s*[-–]\s*\d{4})?$/.test(year.trim())
            ? 'A year, like 2026 or 2020-2026'
            : undefined;

    const { publish } = operation;
    useEffect(() => {
        publish({
            cards: [{ label: info.name, text }],
            text,
            file: 'LICENSE',
            title: `LICENSE · ${info.name}`,
        });
    }, [info.name, publish, text]);

    return (
        <div data-enter-group className={SPLIT}>
            <Panel
                fill
                flush
                title="License"
                settings={
                    <>
                        <TextBox
                            label="Year"
                            icon={Calendar03Icon}
                            value={year}
                            onChange={setYear}
                            placeholder={String(new Date().getFullYear())}
                            invalid={yearError}
                            className="min-w-28 basis-auto sm:max-w-36"
                        />
                        <TextBox
                            className="min-w-36 basis-auto sm:max-w-none"
                            label="Copyright holder"
                            icon={UserIcon}
                            value={name}
                            onChange={setName}
                            placeholder="Copyright holder: you or your company"
                        />
                    </>
                }
            >
                <div
                    role="radiogroup"
                    aria-label="License"
                    className="ws-scroll sec-cascade min-h-0 flex-1 divide-y divide-slate-100 overflow-y-auto dark:divide-white/5"
                >
                    {LICENSE_IDS.map((l) => {
                        const x = LICENSES[l];
                        const on = l === info.id;
                        return (
                            <label
                                key={l}
                                className={cn(
                                    'sec-row flex cursor-pointer items-start gap-3 px-4 py-2.5',
                                    on
                                        ? 'bg-brand-50/70 dark:bg-brand-500/10'
                                        : 'hover:bg-slate-50 dark:hover:bg-white/5',
                                )}
                            >
                                <input
                                    type="radio"
                                    name="license"
                                    className="mt-1 size-3.5 shrink-0 accent-brand-600"
                                    checked={on}
                                    onChange={() => setId(l)}
                                />
                                <span className="grid min-w-0 gap-0.5">
                                    <span className="flex flex-wrap items-center gap-1.5">
                                        <span className="text-sm font-medium">{x.name}</span>
                                        <Tag>{x.kind}</Tag>
                                        {x.patents && <Tag>Patent grant</Tag>}
                                    </span>
                                    <span className="text-xs text-slate-500 dark:text-slate-400">
                                        {x.pick}
                                    </span>
                                </span>
                            </label>
                        );
                    })}
                </div>
            </Panel>
            <Panel
                fill
                flush
                title={operation.result?.snapshot ? 'Saved license' : 'LICENSE'}
                actions={
                    <ResultActions
                        operation={operation}
                        copyLabel="the license"
                        filename="LICENSE"
                    />
                }
            >
                <Motion motionKey={info.id} className="ws-scroll min-h-0 flex-1 overflow-auto">
                    <p className={HEAD}>
                        {info.name} · {info.id}
                        {info.named
                            ? !name.trim() && ' · type the copyright holder to fill [name]'
                            : ' · names no holder, so Year and Copyright holder aren’t used'}
                    </p>
                    <div className="sec-swap px-1">
                        <CodeView text={text.trimEnd()} language="text" wrap />
                    </div>
                </Motion>
            </Panel>
        </div>
    );
}

function Tag({ children }: { children: string }) {
    return (
        <span className="rounded-full border border-slate-200 px-1.5 py-px text-[11px] text-slate-500 dark:border-white/10 dark:text-slate-400">
            {children}
        </span>
    );
}

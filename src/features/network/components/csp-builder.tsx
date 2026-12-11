import { Cancel01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useEffect, useMemo, useState } from 'react';

import { CopyChip } from '@/features/json/components/result/cards-view';
import { ResultActions } from '@/features/security/components/security-results';
import { EVEN_SPLIT } from '@/features/security/components/layout';
import { Empty, Motion, Panel } from '@/features/security/components/security-ui';
import type { Operation } from '@/features/security/components/security-workspace';
import { usePreference } from '@/features/utilities/preferences';

import {
    buildCsp,
    CSP_DIRECTIVES,
    cspIssues,
    cspSnippets,
    type Directives,
    parseCsp,
    suggestions,
} from '../csp';
import { Band, Fact, Muted } from './facts';
import { Scorecard } from './scorecard';
import { useHandedInput } from '@/features/library/paste-input';

const CHIP =
    'inline-flex h-7 items-center gap-1 rounded-md border px-2 font-mono text-xs transition-colors';

/** One directive: its sources as chips (× removes), a box to add more, and suggested ones. */
function DirectiveRow({
    name,
    about,
    sources,
    onChange,
}: {
    name: string;
    about?: string;
    sources: string[] | undefined;
    onChange: (sources: string[] | undefined) => void;
}) {
    const [draft, setDraft] = useState('');
    const list = sources ?? [];
    const add = (more: string[]) => {
        const next = [...list, ...more.filter((s) => s && !list.includes(s))];
        if (next.length !== list.length) onChange(next);
        setDraft('');
    };
    const remove = (s: string) => {
        const next = list.filter((x) => x !== s);
        onChange(next.length ? next : undefined);
    };
    const offer = suggestions(name).filter((s) => !list.includes(s));
    return (
        <li className="grid gap-1.5 px-4 py-2.5">
            <p className="flex min-w-0 items-baseline gap-2">
                <span className="font-mono text-xs font-semibold text-slate-900 dark:text-white">
                    {name}
                </span>
                {about && (
                    <span className="truncate text-xs text-slate-500 dark:text-slate-400">
                        {about}
                    </span>
                )}
            </p>
            <div className="flex flex-wrap items-center gap-1.5">
                {list.map((s) => (
                    <span
                        key={s}
                        className={`${CHIP} border-brand-200 bg-brand-50 text-brand-800 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-200`}
                    >
                        {s}
                        <button
                            type="button"
                            aria-label={`Remove ${s} from ${name}`}
                            onClick={() => remove(s)}
                            className="-mr-1 grid size-5 place-items-center rounded text-brand-700/70 hover:bg-brand-100 hover:text-brand-900 dark:text-brand-200/70 dark:hover:bg-brand-500/20"
                        >
                            <HugeiconsIcon icon={Cancel01Icon} size={12} />
                        </button>
                    </span>
                ))}
                {offer.map((s) => (
                    <button
                        key={s}
                        type="button"
                        onClick={() => add([s])}
                        className={`${CHIP} border-dashed border-slate-300 text-slate-500 hover:border-brand-400 hover:text-brand-700 dark:border-white/15 dark:text-slate-400 dark:hover:text-brand-300`}
                    >
                        + {s}
                    </button>
                ))}
                <input
                    aria-label={`Add a source to ${name}`}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter' || (e.key === ' ' && draft.trim())) {
                            e.preventDefault();
                            add(draft.trim().split(/\s+/));
                        }
                    }}
                    onBlur={() => draft.trim() && add(draft.trim().split(/\s+/))}
                    placeholder="Add a source…"
                    spellCheck={false}
                    autoCapitalize="none"
                    className="h-7 w-36 rounded-md border border-slate-200 bg-white px-2 font-mono text-xs text-slate-800 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30 focus:outline-none dark:border-white/10 dark:bg-zinc-900 dark:text-slate-100"
                />
            </div>
        </li>
    );
}

/** Build a Content-Security-Policy directive by directive, or paste one to check and edit it. */
export default function CspBuilder({ operation }: { operation: Operation }) {
    const [policy, setPolicy] = usePreference('csp.policy', '');
    useHandedInput(operation.initialInput, policy, setPolicy);
    const directives = useMemo(() => parseCsp(policy), [policy]);
    const built = buildCsp(directives);
    const findings = useMemo(() => (directives.length ? cspIssues(directives) : []), [directives]);
    const get = (n: string) => directives.find(([x]) => x === n)?.[1];
    const set = (name: string, sources: string[] | undefined) => {
        const next: Directives = directives.some(([n]) => n === name)
            ? directives.flatMap(([n, s]): Directives =>
                  n !== name ? [[n, s]] : sources ? [[n, sources]] : [],
              )
            : sources
              ? [...directives, [name, sources]]
              : directives;
        setPolicy(buildCsp(next));
    };
    // Directives from a pasted policy that the builder doesn't list: shown after the rest
    const extra = directives.filter(([n]) => !CSP_DIRECTIVES.some((d) => d.name === n));

    const { publish } = operation;
    useEffect(() => {
        publish(
            built
                ? {
                      cards: [
                          { label: 'Content-Security-Policy', text: built },
                          ...findings
                              .filter((f) => f.level !== 'good')
                              .map((f) => ({ label: f.title, text: f.detail, group: 'Check' })),
                      ],
                      text: `Content-Security-Policy: ${built}`,
                      file: 'csp.txt',
                  }
                : undefined,
        );
    }, [built, findings, publish]);

    return (
        <div data-enter-group className={EVEN_SPLIT}>
            <Panel fill flush title="Directives">
                <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
                    <label className="grid gap-1 border-b border-slate-200 px-4 py-3 dark:border-white/10">
                        <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                            Policy: type, paste or build it below
                        </span>
                        <textarea
                            value={policy}
                            onChange={(e) => setPolicy(e.target.value)}
                            rows={3}
                            spellCheck={false}
                            autoCapitalize="none"
                            placeholder="default-src 'self'; script-src 'self'; object-src 'none'"
                            className="w-full resize-y rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs leading-relaxed text-slate-800 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30 focus:outline-none dark:border-white/10 dark:bg-zinc-900 dark:text-slate-100"
                        />
                    </label>
                    <ul className="divide-y divide-slate-100 dark:divide-white/5">
                        {CSP_DIRECTIVES.map((d) =>
                            d.flag ? (
                                <li key={d.name} className="px-4 py-2.5">
                                    <label className="flex items-center gap-2 text-xs">
                                        <input
                                            type="checkbox"
                                            checked={!!get(d.name)}
                                            onChange={(e) =>
                                                set(d.name, e.target.checked ? [] : undefined)
                                            }
                                            className="size-4 accent-brand-600"
                                        />
                                        <span className="font-mono font-semibold">{d.name}</span>
                                        <span className="text-slate-500 dark:text-slate-400">
                                            {d.about}
                                        </span>
                                    </label>
                                </li>
                            ) : (
                                <DirectiveRow
                                    key={d.name}
                                    name={d.name}
                                    about={d.about}
                                    sources={get(d.name)}
                                    onChange={(s) => set(d.name, s)}
                                />
                            ),
                        )}
                        {extra.map(([n, s]) => (
                            <DirectiveRow
                                key={n}
                                name={n}
                                sources={s}
                                onChange={(x) => set(n, x)}
                            />
                        ))}
                    </ul>
                </div>
            </Panel>
            <Panel
                fill
                flush
                title={operation.result?.snapshot ? 'Saved policy' : 'Policy'}
                actions={
                    built ? (
                        <ResultActions
                            operation={operation}
                            copyLabel="header"
                            filename="csp.txt"
                        />
                    ) : undefined
                }
            >
                <Motion
                    motionKey={built ? 'policy' : 'empty'}
                    className="flex min-h-0 flex-1 flex-col overflow-y-auto"
                >
                    {!built ? (
                        <Empty task="csp-build" title="Your policy and its checks will appear here">
                            Add sources to the directives on the left, or paste a policy into the
                            box above them. Each change is checked for the usual holes, like{' '}
                            {"'unsafe-inline'"} scripts or a missing object-src.
                        </Empty>
                    ) : (
                        <div aria-live="polite">
                            <Scorecard
                                findings={findings}
                                noun="policy checks"
                                fixTitle="Fix the policy"
                            />
                            <Band>What each check means</Band>
                            <div className="sec-cascade">
                                {findings.map((f) => (
                                    <Fact key={f.title} label={f.tile ?? f.title} level={f.level}>
                                        <p className="text-sm font-medium">{f.title}</p>
                                        <Muted>{f.detail}</Muted>
                                    </Fact>
                                ))}
                            </div>
                            <Band>Use it</Band>
                            <div className="sec-cascade divide-y divide-slate-100 dark:divide-white/5">
                                {cspSnippets(built).map((s) => (
                                    <section key={s.label} className="sec-row grid gap-1 px-4 py-3">
                                        <p className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
                                            {s.label}
                                            <span className="ml-auto">
                                                <CopyChip text={s.text} what={s.label} iconOnly />
                                            </span>
                                        </p>
                                        <code className="font-mono text-xs break-all text-slate-800 dark:text-slate-100">
                                            {s.text}
                                        </code>
                                        {s.note && <Muted>{s.note}</Muted>}
                                    </section>
                                ))}
                            </div>
                        </div>
                    )}
                </Motion>
            </Panel>
        </div>
    );
}

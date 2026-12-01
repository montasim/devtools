import {
    AlertCircleIcon,
    BotIcon,
    BrowserIcon,
    ComputerIcon,
    CpuIcon,
    SmartPhone01Icon,
    Tablet01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { useNavigate } from '@tanstack/react-router';
import { useEffect, useMemo, useState } from 'react';

import rawAgents from '@legacy/user-agent/data/userAgents.json';
import { Button } from '@/components/ui/button';
import { CopyChip } from '@/features/json/components/result/cards-view';
import { taskLink, type TaskId } from '@/features/json/tasks/registry';
import { ResultActions } from '@/features/security/components/security-results';
import { Bar, Card, Empty, Motion } from '@/features/security/components/security-ui';
import type { Operation } from '@/features/security/components/security-workspace';
import { usePreference } from '@/features/utilities/preferences';
import { rowsReport, TextBox, type ValueRow } from '@/features/utilities/components/kit';
import {
    GroupBand,
    GroupedReference,
    type RefGroup,
} from '@/features/utilities/components/reference-page';
import { cn } from '@/lib/utils';

import { COMMON_USER_AGENTS, readUserAgent, type TokenKind, uaTokens, type UserAgent } from '../ua';

const DEVICE_ICON: Record<UserAgent['device'], IconSvgElement> = {
    Desktop: ComputerIcon,
    Mobile: SmartPhone01Icon,
    Tablet: Tablet01Icon,
    Bot: BotIcon,
};

interface Hints {
    platform: string;
    brands: string;
    architecture: string;
    model: string;
}

/** What this browser says about itself through client hints (Chromium only): the real OS version. */
function useClientHints(enabled: boolean) {
    const [hints, setHints] = useState<Hints | null>(null);
    useEffect(() => {
        const data = (
            navigator as Navigator & {
                userAgentData?: {
                    getHighEntropyValues: (k: string[]) => Promise<Record<string, unknown>>;
                };
            }
        ).userAgentData;
        if (!enabled || !data) return;
        let live = true;
        data.getHighEntropyValues([
            'platform',
            'platformVersion',
            'architecture',
            'model',
            'fullVersionList',
        ]).then((v) => {
            if (!live) return;
            const list = (v.fullVersionList as { brand: string; version: string }[] | undefined)
                ?.filter((b) => !/Not.?A.?Brand/i.test(b.brand))
                .map((b) => `${b.brand} ${b.version}`)
                .join(' · ');
            const platformVersion = String(v.platformVersion ?? '');
            // Windows 11 reports platformVersion 13 or higher
            const windows =
                v.platform === 'Windows' && platformVersion
                    ? Number(platformVersion.split('.')[0]) >= 13
                        ? 'Windows 11'
                        : 'Windows 10'
                    : '';
            setHints({
                platform:
                    `${windows || String(v.platform)} ${windows ? '' : platformVersion}`.trim(),
                brands: list ?? '',
                architecture: String(v.architecture ?? ''),
                model: String(v.model ?? ''),
            });
        });
        return () => {
            live = false;
        };
    }, [enabled]);
    return enabled ? hints : null;
}

const KIND: Record<TokenKind, { label: string; tone: string }> = {
    legacy: {
        label: 'Legacy',
        tone: 'bg-slate-100 text-slate-500 dark:bg-white/10 dark:text-slate-400',
    },
    platform: {
        label: 'Platform',
        tone: 'bg-sky-50 text-sky-800 ring-sky-200 dark:bg-sky-500/10 dark:text-sky-200 dark:ring-sky-500/30',
    },
    engine: {
        label: 'Engine',
        tone: 'bg-violet-50 text-violet-800 ring-violet-200 dark:bg-violet-500/10 dark:text-violet-200 dark:ring-violet-500/30',
    },
    browser: {
        label: 'Browser',
        tone: 'bg-brand-50 text-brand-800 ring-brand-200 dark:bg-brand-500/10 dark:text-brand-200 dark:ring-brand-500/30',
    },
    compat: {
        label: 'Compatibility',
        tone: 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300',
    },
    device: {
        label: 'Device',
        tone: 'bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-200 dark:ring-amber-500/30',
    },
    bot: {
        label: 'Bot',
        tone: 'bg-rose-50 text-rose-800 ring-rose-200 dark:bg-rose-500/10 dark:text-rose-200 dark:ring-rose-500/30',
    },
    other: {
        label: 'Added',
        tone: 'bg-orange-50 text-orange-800 ring-orange-200 dark:bg-orange-500/10 dark:text-orange-200 dark:ring-orange-500/30',
    },
};

/** The string coloured part by part, then each part said in words. */
function Anatomy({ ua }: { ua: string }) {
    const tokens = uaTokens(ua);
    return (
        <section aria-label="The string, part by part">
            <GroupBand title="The string, part by part" count={`${tokens.length} parts`} />
            <p className="flex flex-wrap gap-1 px-4 py-3 font-mono text-xs leading-6">
                {tokens.map((t, i) => (
                    <span
                        key={i}
                        title={`${KIND[t.kind].label}: ${t.note}`}
                        className={cn(
                            'rounded px-1.5 ring-1 ring-transparent ring-inset',
                            KIND[t.kind].tone,
                        )}
                    >
                        {t.text}
                    </span>
                ))}
            </p>
            <ul className="sec-cascade divide-y divide-slate-100 border-t border-slate-100 dark:divide-white/5 dark:border-white/5">
                {tokens.map((t, i) => (
                    <li
                        key={i}
                        className="sec-row grid grid-cols-[6.5rem_minmax(0,1fr)] gap-x-3 px-4 py-1.5 sm:grid-cols-[6.5rem_minmax(0,18rem)_minmax(0,1fr)]"
                    >
                        <span>
                            <span
                                className={cn(
                                    'rounded px-1.5 py-0.5 text-[11px] font-medium ring-1 ring-transparent ring-inset',
                                    KIND[t.kind].tone,
                                )}
                            >
                                {KIND[t.kind].label}
                            </span>
                        </span>
                        <span
                            className="truncate font-mono text-xs text-slate-900 dark:text-white"
                            title={t.text}
                        >
                            {t.text}
                        </span>
                        <span className="col-start-2 text-xs text-slate-500 sm:col-start-auto dark:text-slate-400">
                            {t.note}
                        </span>
                    </li>
                ))}
            </ul>
        </section>
    );
}

/** What the user agent claims next to what the browser tells through client hints. */
function HintsCompare({ info, hints }: { info: UserAgent; hints: Hints }) {
    const rows = [
        ['System', `${info.os} ${info.osVersion}`.trim(), hints.platform],
        ['Browser', `${info.browser} ${info.version}`.trim(), hints.brands],
        [
            'Architecture',
            /x64|Win64|x86_64|amd64/i.test(navigator.userAgent)
                ? 'x64'
                : /arm|aarch64/i.test(navigator.userAgent)
                  ? 'ARM'
                  : '',
            hints.architecture,
        ],
        ['Model', hints.model && info.model, hints.model],
    ].filter(([, a, b]) => a || b);
    return (
        <section aria-label="User agent and client hints">
            <GroupBand
                title="User agent vs client hints"
                count="this browser"
                note="Client hints carry what the user agent string freezes"
            />
            <div role="table" className="text-sm">
                <div
                    role="row"
                    className="grid grid-cols-[7rem_minmax(0,1fr)_minmax(0,1fr)] gap-x-4 border-b border-slate-100 px-4 py-1.5 text-xs font-semibold tracking-wide text-slate-500 uppercase dark:border-white/5 dark:text-slate-400"
                >
                    <span role="columnheader" />
                    <span role="columnheader">User agent says</span>
                    <span role="columnheader">Client hints say</span>
                </div>
                {rows.map(([label, said, hinted]) => (
                    <div
                        key={label}
                        role="row"
                        className="sec-row grid grid-cols-[7rem_minmax(0,1fr)_minmax(0,1fr)] gap-x-4 border-b border-slate-100 px-4 py-2 dark:border-white/5"
                    >
                        <span
                            role="rowheader"
                            className="font-medium text-slate-900 dark:text-white"
                        >
                            {label}
                        </span>
                        <span
                            role="cell"
                            className="break-words text-slate-600 dark:text-slate-300"
                        >
                            {said || '–'}
                        </span>
                        <span
                            role="cell"
                            className={cn(
                                'break-words',
                                hinted && hinted !== said
                                    ? 'font-medium text-brand-700 dark:text-brand-300'
                                    : 'text-slate-600 dark:text-slate-300',
                            )}
                        >
                            {hinted || '–'}
                        </span>
                    </div>
                ))}
            </div>
        </section>
    );
}

function Analyze({ operation }: { operation: Operation }) {
    const [ua, setUa] = usePreference('ua.text', '');
    const mine = typeof navigator !== 'undefined' && ua.trim() === navigator.userAgent;
    const info = useMemo(() => (ua.trim() ? readUserAgent(ua.trim()) : null), [ua]);
    const hints = useClientHints(mine);
    const rows = useMemo<ValueRow[]>(
        () =>
            info
                ? [
                      {
                          label: 'Browser',
                          value: `${info.browser} ${info.version}`.trim(),
                          plain: true,
                      },
                      { label: 'Engine', value: info.engine, plain: true },
                      {
                          label: 'System',
                          value: `${info.os} ${info.osVersion}`.trim(),
                          detail: info.osNote || undefined,
                          plain: true,
                      },
                      {
                          label: 'Device',
                          value: [info.device, info.brand, info.model].filter(Boolean).join(' · '),
                          plain: true,
                      },
                  ]
                : [],
        [info],
    );

    const { publish } = operation;
    useEffect(() => {
        const hintRows: ValueRow[] = hints
            ? [
                  { label: 'Client hints: platform', value: hints.platform },
                  { label: 'Client hints: brands', value: hints.brands },
                  { label: 'Client hints: architecture', value: hints.architecture },
              ].filter((r) => r.value)
            : [];
        publish(rows.length ? rowsReport([...rows, ...hintRows], ua.trim()) : undefined);
    }, [hints, publish, rows, ua]);

    const tiles = info
        ? ([
              ['Browser', `${info.browser}`, info.version || '—', BrowserIcon],
              [
                  'Engine',
                  info.engine,
                  info.device === 'Bot' ? 'crawler' : 'renders the page',
                  CpuIcon,
              ],
              ['System', info.os || 'Unknown', info.osVersion || '—', ComputerIcon],
              [
                  'Device',
                  info.device,
                  [info.brand, info.model].filter(Boolean).join(' ') || '—',
                  DEVICE_ICON[info.device],
              ],
          ] as const)
        : [];
    return (
        <Card label="User agent analyzer">
            <Bar
                className="gap-x-3"
                actions={
                    <>
                        <Button
                            variant="primary"
                            size="sm"
                            className="px-3"
                            onClick={() => setUa(navigator.userAgent)}
                        >
                            <HugeiconsIcon icon={BrowserIcon} size={14} />
                            Mine
                        </Button>
                        {rows.length > 0 && (
                            <ResultActions operation={operation} filename="user-agent.txt" />
                        )}
                    </>
                }
            >
                <TextBox
                    label="User agent"
                    icon={SmartPhone01Icon}
                    value={ua}
                    onChange={setUa}
                    placeholder="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 …"
                    mono
                    className="sm:max-w-none"
                />
            </Bar>
            <Motion motionKey={info ? ua : 'empty'} className="min-h-0 flex-1 overflow-y-auto">
                {!info ? (
                    <Empty
                        task="ua-analyze"
                        title="Browser, system and device will appear here"
                        onSample={() => setUa(navigator.userAgent)}
                    >
                        Paste a user agent string above, or use Mine for this browser’s. Samples has
                        common browsers and bots to try.
                    </Empty>
                ) : (
                    <>
                        <div className="sec-cascade grid grid-cols-2 gap-3 p-4 lg:grid-cols-4">
                            {tiles.map(([label, value, sub, icon]) => (
                                <div
                                    key={label}
                                    className="sec-tile rounded-xl border border-slate-200 p-4 dark:border-white/10"
                                >
                                    <p className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                                        <HugeiconsIcon icon={icon} size={14} />
                                        {label}
                                    </p>
                                    <p className="mt-1.5 truncate text-lg font-semibold text-slate-900 dark:text-white">
                                        {value}
                                    </p>
                                    <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                                        {sub}
                                    </p>
                                </div>
                            ))}
                        </div>
                        {info.osNote && (
                            <p className="mx-4 -mt-1 mb-3 flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">
                                <HugeiconsIcon
                                    icon={AlertCircleIcon}
                                    size={14}
                                    className="mt-px shrink-0"
                                />
                                {info.osNote}
                            </p>
                        )}
                        {hints && <HintsCompare info={info} hints={hints} />}
                        <Anatomy ua={ua.trim()} />
                    </>
                )}
            </Motion>
        </Card>
    );
}

/* ---------------------------------------------------------------------------------------------- */

interface Sample {
    ua: string;
    label: string;
    group: string;
    browser: string;
    system: string;
    device: UserAgent['device'];
}
const SAMPLES: Sample[] = (() => {
    const seen = new Set<string>();
    const out: Sample[] = [];
    const add = (ua: string, label?: string) => {
        if (seen.has(ua)) return;
        seen.add(ua);
        const u = readUserAgent(ua);
        out.push({
            ua,
            browser: `${u.browser} ${u.version.split('.')[0]}`.trim(),
            system: [u.os, u.osVersion].filter(Boolean).join(' ') || '–',
            device: u.device,
            label:
                label ??
                [
                    `${u.browser} ${u.version.split('.')[0]}`.trim(),
                    [u.os, u.osVersion].filter(Boolean).join(' '),
                    u.device,
                ]
                    .filter(Boolean)
                    .join(' · '),
            group: label
                ? 'Current browsers'
                : u.device === 'Bot'
                  ? 'Bots and crawlers'
                  : u.device === 'Desktop'
                    ? 'Desktop'
                    : 'Phones and tablets',
        });
    };
    for (const c of COMMON_USER_AGENTS) add(c.ua, c.label);
    for (const ua of rawAgents as string[]) add(ua);
    return out;
})();
const GROUPS: RefGroup[] = [
    'Current browsers',
    'Desktop',
    'Phones and tablets',
    'Bots and crawlers',
].map((g) => ({ value: g, label: g }));
const groupOf = (s: Sample) => s.group;
const matches = (s: Sample, q: string) =>
    s.ua.toLowerCase().includes(q) || s.label.toLowerCase().includes(q);
const card = (s: Sample) => ({ label: s.label, text: s.ua });

function Samples({ operation }: { operation: Operation }) {
    const navigate = useNavigate();
    const [, setUa] = usePreference('ua.text', '');
    return (
        <GroupedReference
            label="User agent samples"
            noun="user agents"
            items={SAMPLES}
            groups={GROUPS}
            groupOf={groupOf}
            matches={matches}
            placeholder="Search a browser, system or device, e.g. iPhone, Firefox or Googlebot"
            operation={operation}
            filename="user-agents.txt"
            card={card}
        >
            {(items) => (
                <div role="table" aria-label="User agents" className="text-xs">
                    <div
                        role="row"
                        className="hidden grid-cols-[minmax(0,9rem)_minmax(0,10rem)_5.5rem_minmax(0,1fr)] gap-x-4 border-b border-slate-100 px-4 py-1.5 font-semibold tracking-wide text-slate-500 uppercase lg:grid dark:border-white/5 dark:text-slate-400"
                    >
                        <span role="columnheader">Browser</span>
                        <span role="columnheader">System</span>
                        <span role="columnheader">Device</span>
                        <span role="columnheader">User agent</span>
                    </div>
                    <ul className="sec-cascade divide-y divide-slate-100 dark:divide-white/5">
                        {items.slice(0, 300).map((s) => (
                            <li key={s.ua} role="row" className="sec-row group relative">
                                <button
                                    type="button"
                                    title="Analyze this user agent"
                                    onClick={() => {
                                        setUa(s.ua);
                                        void navigate(taskLink('ua-analyze' as TaskId));
                                    }}
                                    className="grid w-full grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-0.5 px-4 py-2 pr-14 text-left hover:bg-slate-50 lg:grid-cols-[minmax(0,9rem)_minmax(0,10rem)_5.5rem_minmax(0,1fr)] lg:items-center dark:hover:bg-white/5"
                                >
                                    <span
                                        role="cell"
                                        className="truncate font-medium text-slate-900 dark:text-white"
                                    >
                                        {s.browser}
                                        <span className="font-normal text-slate-500 lg:hidden">
                                            {' '}
                                            · {s.system}
                                        </span>
                                    </span>
                                    <span
                                        role="cell"
                                        className="hidden truncate text-slate-600 lg:block dark:text-slate-300"
                                    >
                                        {s.system}
                                    </span>
                                    <span role="cell" className="row-start-1 lg:row-start-auto">
                                        <span
                                            className={cn(
                                                'inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px]',
                                                s.device === 'Bot'
                                                    ? 'bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300'
                                                    : 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300',
                                            )}
                                        >
                                            <HugeiconsIcon icon={DEVICE_ICON[s.device]} size={12} />
                                            {s.device}
                                        </span>
                                    </span>
                                    <span
                                        role="cell"
                                        className="col-span-2 truncate font-mono text-[11px] text-slate-500 lg:col-span-1 dark:text-slate-400"
                                    >
                                        {s.ua}
                                    </span>
                                </button>
                                <span className="absolute top-1/2 right-3 -translate-y-1/2 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100 [@media(hover:none)]:opacity-100">
                                    <CopyChip text={s.ua} what="user agent" iconOnly />
                                </span>
                            </li>
                        ))}
                    </ul>
                    {items.length > 300 && (
                        <p className="px-4 py-3 text-slate-500">
                            The first 300 of {items.length} are listed; search to narrow them.
                        </p>
                    )}
                </div>
            )}
        </GroupedReference>
    );
}

export default function UserAgentPage({ task, operation }: { task: TaskId; operation: Operation }) {
    return task === 'ua-samples' ? (
        <Samples operation={operation} />
    ) : (
        <Analyze operation={operation} />
    );
}

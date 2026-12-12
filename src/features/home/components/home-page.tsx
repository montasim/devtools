import {
    AiChat02Icon,
    ArrowRight01Icon,
    PlusSignIcon,
    Search01Icon,
    ShieldKeyIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { Link, useNavigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { WhatsNew } from './whats-new';

import { useModKey } from '@/components/layout/use-mod-key';
import { Segmented } from '@/components/ui/segmented';
import { useFavoriteTools } from '@/features/catalog/favorites';
import { TOOL_COUNT } from '@/features/catalog/tools';
import {
    isToolId,
    TASKS,
    taskLink,
    toolOf,
    TOOLS,
    type TaskId,
} from '@/features/json/tasks/registry';
import { ago } from '@/features/library/format';
import { loadIntoWorkspace } from '@/features/library/open-in-workspace';
import { useLibrary } from '@/features/library/use-library';
import { startDestination } from '@/features/settings/app-settings';
import { useNow } from '@/hooks/use-now';
import { cn } from '@/lib/utils';
import { openSearch, openSearchFor } from '@/stores/ui-store';

import { HomeCategories } from './home-categories';
import { ToolIntake } from './tool-intake';

/** The suggestions under the search box: the jobs people come for most. */
const SUGGESTIONS = [
    { task: 'image-compress', label: 'Compress images' },
    { task: 'format', label: 'Format JSON' },
    { task: 'pdf-workflow-merge', label: 'Merge PDFs' },
    { task: 'business-invoice', label: 'Make an invoice' },
    { task: 'image-workflow-remove-background', label: 'Remove a background' },
] as const satisfies readonly { task: TaskId; label: string }[];

const HEADING = 'text-[15px] font-semibold tracking-tight text-ink';
const MORE = 'inline-flex items-center gap-1 text-[13px] text-subtle hover:text-ink';
const CARD = 'rounded-xl border border-line bg-surface';

const greeting = (now: number) => {
    if (!now) return 'Hello';
    const hour = new Date(now).getHours();
    return hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
};

/** The page's focus: typing opens ⌘K's results, or asks the AI workspace in Ask AI. */
function HomeSearch() {
    const navigate = useNavigate();
    const mod = useModKey();
    const [mode, setMode] = useState<'tools' | 'ai'>('tools');
    const [text, setText] = useState('');
    return (
        <form
            className="flex h-12 w-full max-w-[640px] items-center gap-2 rounded-xl border border-line-strong bg-surface pr-1.5 pl-3.5 shadow-soft focus-within:border-brand focus-within:ring-3 focus-within:ring-brand-soft"
            onSubmit={(event) => {
                event.preventDefault();
                if (mode === 'ai' && text.trim())
                    void navigate({ to: '/ai-workspace', search: { ask: text.trim() } });
            }}
        >
            <HugeiconsIcon icon={Search01Icon} size={18} className="shrink-0 text-subtle" />
            <input
                aria-label={mode === 'tools' ? 'Search tools' : 'Ask the AI workspace'}
                placeholder={
                    mode === 'tools'
                        ? 'Search tools, or describe what you need'
                        : 'Say what to do, like “compress these photos under 1 MB”'
                }
                value={mode === 'ai' ? text : ''}
                onChange={(event) => {
                    if (mode === 'ai') setText(event.target.value);
                    // Same results as ⌘K, opened with what was typed
                    else if (event.target.value) openSearchFor(event.target.value);
                }}
                className="min-w-0 flex-1 bg-transparent text-[15px] text-ink outline-hidden placeholder:text-subtle"
            />
            <Segmented
                ariaLabel="Search or ask"
                value={mode}
                onChange={setMode}
                items={[
                    { value: 'tools', label: 'Tools' },
                    {
                        value: 'ai',
                        label: 'Ask AI',
                        icon: <HugeiconsIcon icon={AiChat02Icon} />,
                    },
                ]}
                className="max-sm:hidden"
            />
            <kbd className="rounded border border-line px-1.5 font-mono text-[11px] text-subtle max-sm:hidden">
                {mod}K
            </kbd>
        </form>
    );
}

/** The last work, reopened with its content: not an empty tool. */
function ContinueRow() {
    const { recent } = useLibrary();
    const now = useNow();
    const navigate = useNavigate();
    return (
        <section aria-labelledby="home-continue" data-enter>
            <div className="mb-2.5 flex items-center justify-between gap-2">
                <h2 id="home-continue" className={HEADING}>
                    Pick up where you left off
                </h2>
                <Link to="/library" hash="recent" className={MORE}>
                    Library
                    <HugeiconsIcon icon={ArrowRight01Icon} size={14} />
                </Link>
            </div>
            {recent.length ? (
                <ul className="sec-cascade grid grid-cols-2 gap-3 @4xl/workspace:grid-cols-4">
                    {recent.slice(0, 4).map((item) => {
                        const tool = toolOf(item.task);
                        const lines = item.content.split('\n').slice(0, 4);
                        return (
                            <li key={item.id} className="min-w-0">
                                <button
                                    type="button"
                                    className={cn(
                                        CARD,
                                        'group w-full overflow-hidden text-left hover:border-line-strong focus-visible:outline-2 focus-visible:outline-brand',
                                    )}
                                    onClick={() => {
                                        loadIntoWorkspace(item);
                                        void navigate(taskLink(item.task));
                                    }}
                                >
                                    <span
                                        aria-hidden="true"
                                        className="block h-24 overflow-hidden border-b border-line bg-surface-2 px-3 py-2.5"
                                    >
                                        {item.content.trim() ? (
                                            lines.map((line, index) => (
                                                <span
                                                    key={index}
                                                    className="block truncate font-mono text-[11px] leading-5 text-subtle"
                                                >
                                                    {line || ' '}
                                                </span>
                                            ))
                                        ) : (
                                            <span className="grid h-full place-items-center text-subtle">
                                                <HugeiconsIcon icon={tool.icon} size={28} />
                                            </span>
                                        )}
                                    </span>
                                    <span className="block px-3 py-2.5">
                                        <span className="block truncate text-[13px] font-medium text-ink group-hover:underline">
                                            {TASKS[item.task].label}
                                        </span>
                                        <span className="mt-0.5 block truncate text-xs text-subtle">
                                            {tool.name}
                                            {now > 0 && ` · ${ago(item.createdAt, now)}`}
                                        </span>
                                    </span>
                                </button>
                            </li>
                        );
                    })}
                </ul>
            ) : (
                <p className="rounded-xl border border-dashed border-line px-4 py-3 text-sm text-subtle">
                    What you work on appears here, so a click reopens it. It stays in this browser.
                </p>
            )}
        </section>
    );
}

/** Starred tools as tiles; Add opens search, where the star keeps a tool here. */
function Toolkit() {
    const [stored] = useFavoriteTools();
    const favorites = stored.filter(isToolId);
    return (
        <section aria-labelledby="home-toolkit" className="min-w-0">
            <h2 id="home-toolkit" className={cn(HEADING, 'mb-2.5')}>
                Your toolkit
            </h2>
            <ul className={cn(CARD, 'flex flex-wrap items-start gap-1 p-2.5')}>
                {favorites.map((id) => (
                    <li key={id}>
                        <Link
                            {...taskLink(TOOLS[id].defaultTask)}
                            className="grid w-[60px] justify-items-center gap-1 rounded-lg p-1 text-center text-[11px] text-subtle hover:bg-surface-2 hover:text-ink"
                        >
                            <span className="grid size-10 place-items-center rounded-xl bg-brand-soft text-brand-ink">
                                <HugeiconsIcon icon={TOOLS[id].icon} size={19} />
                            </span>
                            <span className="w-full truncate">{TOOLS[id].name}</span>
                        </Link>
                    </li>
                ))}
                {!favorites.length && (
                    <li className="flex min-h-[60px] flex-1 items-center px-2 text-[13px] text-subtle">
                        Star a tool in search or the sidebar to keep it here.
                    </li>
                )}
                <li>
                    <button
                        type="button"
                        onClick={openSearch}
                        className="grid w-[60px] justify-items-center gap-1 rounded-lg p-1 text-[11px] text-subtle hover:bg-surface-2 hover:text-ink"
                    >
                        <span className="grid size-10 place-items-center rounded-xl border border-dashed border-line-strong">
                            <HugeiconsIcon icon={PlusSignIcon} size={18} />
                        </span>
                        Add
                    </button>
                </li>
            </ul>
        </section>
    );
}

function AskInstead() {
    return (
        <section aria-labelledby="home-ask" className="min-w-0">
            <h2 id="home-ask" className={cn(HEADING, 'mb-2.5')}>
                Ask instead
            </h2>
            <div className="flex min-h-[84px] items-center gap-3 rounded-xl border border-ai/20 bg-ai-soft p-3.5">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-ai text-white">
                    <HugeiconsIcon icon={AiChat02Icon} size={19} />
                </span>
                <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-ink">Not sure which tool?</span>
                    <span className="block text-[13px] text-subtle">
                        Say it in your words. The AI picks the tools and shows each step.
                    </span>
                </span>
                <Link
                    to="/ai-workspace"
                    className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-3 text-[13px] font-medium text-ink hover:bg-surface-2"
                >
                    Ask AI
                    <HugeiconsIcon icon={ArrowRight01Icon} size={14} />
                </Link>
            </div>
        </section>
    );
}

export function HomePage() {
    const navigate = useNavigate();
    useEffect(() => {
        const to = startDestination();
        if (to) void navigate({ to, replace: true });
    }, [navigate]);
    const now = useNow();

    return (
        <main id="main" className="page-scroll min-h-0 flex-1 overflow-y-auto">
            <div data-enter-group className="mx-auto grid max-w-[1180px] gap-8 pb-8">
                <header
                    data-enter
                    className="relative isolate grid justify-items-center gap-3.5 pt-8 text-center"
                >
                    <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 -top-6 -z-10 h-56 bg-[radial-gradient(ellipse_at_top,var(--color-brand-soft),transparent_70%)]"
                    />
                    <p className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-0.5 text-xs text-subtle">
                        <HugeiconsIcon icon={ShieldKeyIcon} size={13} className="text-brand" />
                        {TOOL_COUNT} tools · they run on your device
                    </p>
                    <h1 className="text-3xl font-semibold tracking-tight text-balance text-ink sm:text-[34px]">
                        {greeting(now)}. What’s next?
                    </h1>
                    <HomeSearch />
                    <ul className="flex max-w-[780px] flex-wrap justify-center gap-2">
                        {SUGGESTIONS.map(({ task, label }, index) => (
                            // Phones keep two suggestions
                            <li key={task} className={cn(index > 1 && 'max-sm:hidden')}>
                                <Link
                                    {...taskLink(task)}
                                    className="inline-flex h-8 items-center gap-1.5 rounded-full border border-line bg-surface px-3 text-[13px] text-ink hover:border-line-strong hover:bg-surface-2"
                                >
                                    <HugeiconsIcon
                                        icon={toolOf(task).icon}
                                        size={14}
                                        className="text-subtle"
                                    />
                                    {label}
                                </Link>
                            </li>
                        ))}
                        <li className="sm:hidden">
                            <Link
                                to="/ai-workspace"
                                className="inline-flex h-8 items-center gap-1.5 rounded-full border border-ai/25 bg-ai-soft px-3 text-[13px] text-ink"
                            >
                                <HugeiconsIcon icon={AiChat02Icon} size={14} className="text-ai" />
                                Ask AI
                            </Link>
                        </li>
                    </ul>
                    <ToolIntake />
                </header>

                <WhatsNew />
                <ContinueRow />

                <div data-enter className="grid gap-4 @3xl/workspace:grid-cols-2">
                    <Toolkit />
                    <AskInstead />
                </div>

                <HomeCategories />
            </div>
        </main>
    );
}

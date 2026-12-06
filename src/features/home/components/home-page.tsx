import { ArrowRight01Icon, Clock01Icon, Search01Icon, StarIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { Link, useNavigate } from '@tanstack/react-router';

import { SiteFooter } from '@/components/layout/site-footer';
import { useModKey } from '@/components/layout/use-mod-key';
import { Button } from '@/components/ui/button';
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
import { useNow } from '@/hooks/use-now';
import { cn } from '@/lib/utils';
import { openSearch } from '@/stores/ui-store';

import { HomeCategories } from './home-categories';
import { QuickToolIllustration } from './quick-tool-illustration';
import { ToolIntake } from './tool-intake';

const quickTools = [
    { task: 'format', label: 'Format JSON' },
    { task: 'b64-encode', label: 'Encode Base64' },
    { task: 'regex-test', label: 'Test a regex' },
    { task: 'qr-create', label: 'Create a QR code' },
    { task: 'pdf-pages', label: 'Organize a PDF' },
    { task: 'timestamp-convert', label: 'Convert a timestamp' },
] as const satisfies readonly { task: TaskId; label: string }[];

const panel = 'rounded-xl border border-slate-200 bg-white dark:border-white/10 dark:bg-zinc-900';
const sectionTitle = 'text-base font-semibold tracking-tight text-slate-900 dark:text-white';
const quiet = 'text-sm text-slate-600 dark:text-slate-400';
const moreLink =
    'inline-flex items-center gap-1.5 text-sm font-medium text-brand-700 hover:underline dark:text-brand-400';
const activityLink =
    'flex min-w-0 items-center gap-2 rounded-lg border px-2.5 text-left focus-visible:outline-2 focus-visible:outline-brand-500 dark:border-white/10';

function HomeActivity() {
    const [storedFavorites] = useFavoriteTools();
    const favorites = storedFavorites.filter(isToolId);
    const { recent } = useLibrary();
    const now = useNow();
    const navigate = useNavigate();

    return (
        <div className="grid min-w-0 gap-3 @2xl/workspace:grid-cols-[minmax(0,1fr)_minmax(0,2.4fr)]">
            <section aria-labelledby="home-favorites" className={cn(panel, 'min-w-0 p-3 sm:p-4')}>
                <h2 id="home-favorites" className={cn(sectionTitle, 'flex items-center gap-2')}>
                    <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-amber-50 text-amber-800 dark:bg-amber-400/10 dark:text-amber-300">
                        <HugeiconsIcon icon={StarIcon} size={17} />
                    </span>
                    Favorites
                </h2>
                {favorites.length ? (
                    <ul className="mt-3 flex flex-wrap gap-2">
                        {favorites.map((id) => (
                            <li key={id} className="min-w-0 max-w-full">
                                <Link
                                    {...taskLink(TOOLS[id].defaultTask)}
                                    className={cn(
                                        activityLink,
                                        'min-h-10 border-amber-100 bg-amber-50/70 text-sm hover:border-amber-200 hover:bg-amber-50 dark:bg-amber-400/5 dark:hover:border-amber-400/25 dark:hover:bg-amber-400/10',
                                    )}
                                >
                                    <HugeiconsIcon
                                        icon={TOOLS[id].icon}
                                        size={16}
                                        className="shrink-0 text-amber-800 dark:text-amber-300"
                                    />
                                    <span className="min-w-0 flex-1 truncate">
                                        {TOOLS[id].name}
                                    </span>
                                    <HugeiconsIcon
                                        icon={ArrowRight01Icon}
                                        size={15}
                                        className="shrink-0 text-slate-400"
                                    />
                                </Link>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <p
                        className={cn(
                            quiet,
                            'mt-3 rounded-lg border border-dashed border-slate-200 px-3 py-2 dark:border-white/15',
                        )}
                    >
                        Star a tool in Quick actions or the sidebar to keep it here.
                    </p>
                )}
            </section>
            <section aria-labelledby="home-recent" className={cn(panel, 'min-w-0 p-3 sm:p-4')}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 id="home-recent" className={cn(sectionTitle, 'flex items-center gap-2')}>
                        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-blue-50 text-blue-800 dark:bg-blue-400/10 dark:text-blue-300">
                            <HugeiconsIcon icon={Clock01Icon} size={17} />
                        </span>
                        Recent work
                    </h2>
                    <Link to="/library" hash="recent" className={moreLink}>
                        View in Library
                    </Link>
                </div>
                {recent.length ? (
                    <ul className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(min(100%,10rem),1fr))] gap-2">
                        {recent.slice(0, 3).map((item) => {
                            const tool = toolOf(item.task);
                            return (
                                <li key={item.id} className="min-w-0">
                                    <button
                                        type="button"
                                        className={cn(
                                            activityLink,
                                            'h-full min-h-14 w-full border-slate-200 py-2 hover:border-blue-200 hover:bg-blue-50/70 dark:hover:border-blue-400/30 dark:hover:bg-blue-400/10',
                                        )}
                                        onClick={() => {
                                            loadIntoWorkspace(item);
                                            void navigate(taskLink(item.task));
                                        }}
                                    >
                                        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-blue-50 text-blue-800 dark:bg-blue-400/10 dark:text-blue-300">
                                            <HugeiconsIcon icon={tool.icon} size={16} />
                                        </span>
                                        <span className="min-w-0 flex-1">
                                            <span className="block truncate text-sm font-medium text-slate-900 dark:text-white">
                                                {tool.name}
                                            </span>
                                            <span className="mt-0.5 flex flex-wrap items-center gap-x-1 text-xs leading-snug text-slate-500 dark:text-slate-400">
                                                <span>{TASKS[item.task].label}</span>
                                                {now > 0 && (
                                                    <span className="whitespace-nowrap">
                                                        · {ago(item.createdAt, now)}
                                                    </span>
                                                )}
                                            </span>
                                        </span>
                                        <HugeiconsIcon
                                            icon={ArrowRight01Icon}
                                            size={15}
                                            className="shrink-0 text-slate-400"
                                        />
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                ) : (
                    <p
                        className={cn(
                            quiet,
                            'mt-3 rounded-lg border border-dashed border-slate-200 px-3 py-2 dark:border-white/15',
                        )}
                    >
                        Recent results from this browser will appear here.
                    </p>
                )}
            </section>
        </div>
    );
}

export function HomePage() {
    const mod = useModKey();
    const [favorites, setFavorites] = useFavoriteTools();

    return (
        <main id="main" className="ws-scroll min-h-0 flex-1 overflow-y-auto px-3 py-3 sm:px-4">
            <div data-enter-group className="space-y-6">
                <div className="grid gap-3 @4xl/workspace:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
                    <header className="relative isolate flex min-w-0 flex-col items-start justify-center overflow-hidden rounded-2xl border border-emerald-100 bg-white px-5 py-6 text-slate-900 sm:px-7 sm:py-7 dark:border-emerald-500/20 dark:bg-zinc-900 dark:text-white">
                        <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 -z-10 bg-linear-to-br from-emerald-50 via-white to-emerald-100 dark:from-emerald-900/45 dark:via-zinc-900 dark:to-emerald-800/40"
                        />
                        <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-y-0 right-0 -z-10 w-2/3 bg-[radial-gradient(#10956936_1px,transparent_1px)] bg-[length:16px_16px] [mask-image:linear-gradient(to_left,black,transparent)] dark:bg-[radial-gradient(#7ee6bd45_1px,transparent_1px)]"
                        />
                        <p className="text-sm font-medium text-emerald-800 dark:text-emerald-200">
                            {TOOL_COUNT} free browser tools
                        </p>
                        <h1 className="mt-2 max-w-xl text-3xl leading-tight font-semibold tracking-tight text-balance sm:text-4xl">
                            Developer tools, ready to use
                        </h1>
                        <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-600 sm:text-base dark:text-slate-300">
                            Format data, work with files, and handle everyday coding tasks in your
                            browser.
                        </p>
                        <Button onClick={openSearch} className="mt-5">
                            <HugeiconsIcon icon={Search01Icon} />
                            Find a tool
                            <kbd className="ml-1 rounded border border-slate-200 px-1.5 font-mono text-[11px] text-slate-500 dark:border-white/20 dark:text-slate-300">
                                {mod} K
                            </kbd>
                        </Button>
                    </header>
                    <ToolIntake />
                </div>

                <section aria-labelledby="home-quick">
                    <h2 id="home-quick" className={sectionTitle}>
                        Quick actions
                    </h2>
                    <ul className="mt-3 grid grid-cols-2 gap-2 @xl/workspace:grid-cols-3 @6xl/workspace:grid-cols-6">
                        {quickTools.map(({ task, label }) => {
                            const { tool } = TASKS[task];
                            const favorite = favorites.includes(tool);
                            return (
                                <li
                                    key={task}
                                    className={cn(
                                        panel,
                                        'group relative min-w-0 transition-colors hover:border-brand-300 dark:hover:border-brand-500/45',
                                    )}
                                >
                                    <Link
                                        {...taskLink(task)}
                                        className="flex h-full min-w-0 flex-col rounded-xl p-1.5 text-sm leading-snug font-medium focus-visible:outline-2 focus-visible:outline-brand-500"
                                    >
                                        <QuickToolIllustration task={task} />
                                        <span className="flex min-h-10 items-center px-1.5 py-2">
                                            {label}
                                        </span>
                                    </Link>
                                    <Button
                                        variant="outline"
                                        size="icon-sm"
                                        aria-label={`Favorite ${toolOf(task).name}`}
                                        aria-pressed={favorite}
                                        title={
                                            favorite ? 'Remove from favorites' : 'Add to favorites'
                                        }
                                        onClick={() =>
                                            setFavorites(
                                                favorite
                                                    ? favorites.filter((id) => id !== tool)
                                                    : [...favorites, tool],
                                            )
                                        }
                                        className={cn(
                                            'absolute top-2.5 right-2.5 dark:bg-zinc-900 dark:hover:bg-zinc-800',
                                            favorite &&
                                                'text-brand-600 dark:text-brand-400 [&_svg]:fill-current',
                                        )}
                                    >
                                        <HugeiconsIcon icon={StarIcon} />
                                    </Button>
                                </li>
                            );
                        })}
                    </ul>
                </section>

                <HomeActivity />

                <HomeCategories />
            </div>
            <SiteFooter compact className="mt-6 px-0 pb-0 sm:px-0" />
        </main>
    );
}

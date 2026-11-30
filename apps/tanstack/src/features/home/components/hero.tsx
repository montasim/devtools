import {
    ArrowDown01Icon,
    Search01Icon,
    SourceCodeIcon,
    SparklesIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { Link } from '@tanstack/react-router';

import { useShell } from '@/components/layout/app-shell';
import { useModKey } from '@/components/layout/use-mod-key';
import { ToolLink } from '@/features/catalog/tool-link';
import { type CatalogTool, findTool, TOOL_COUNT } from '@/features/catalog/tools';

import { HeroDemo } from './hero-demo';

const POPULAR = ['JSON', 'Base64', 'Regex tester', 'Hash', 'UUID & IDs']
    .map(findTool)
    .filter((t): t is CatalogTool & { group: string } => !!t);

/** Hero: pitch, search (the fastest way in), main actions, popular tools, and the live demo. */
export function Hero() {
    const { openSearch } = useShell();
    const mod = useModKey();

    return (
        <section className="border-b border-slate-200 bg-white dark:border-white/10 dark:bg-zinc-900">
            <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-2 lg:py-20">
                <div data-enter-group>
                    <p className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 py-1 pr-3 pl-1 text-xs text-slate-600 dark:border-white/10 dark:bg-white/5 dark:text-slate-300">
                        <span className="rounded-full bg-brand-50 px-2 py-0.5 font-semibold text-brand-700 ring-1 ring-brand-200 ring-inset dark:bg-brand-500/10 dark:text-brand-300 dark:ring-brand-500/30">
                            {TOOL_COUNT} tools
                        </span>
                        Free · no sign-up · runs in your browser
                    </p>
                    <h1 className="mt-5 text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl dark:text-white">
                        Developer tools that just work.
                    </h1>
                    <p className="mt-4 max-w-lg text-lg leading-relaxed text-slate-600 dark:text-slate-300">
                        Paste, get the result, copy. Format JSON, encode Base64, test a regex and
                        more, without installing anything.
                    </p>

                    {/* The fastest way in: search */}
                    <button
                        type="button"
                        data-action="open-search"
                        onClick={openSearch}
                        className="mt-7 flex h-12 w-full max-w-lg items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 text-left text-slate-500 shadow-soft hover:border-slate-300 focus-visible:outline-2 focus-visible:outline-brand-500 dark:border-white/10 dark:bg-zinc-950 dark:text-slate-400"
                    >
                        <HugeiconsIcon
                            icon={Search01Icon}
                            size={18}
                            className="hint-scale shrink-0"
                        />
                        <span className="flex-1 truncate">
                            What do you need? Try “json”, “base64”, “uuid”…
                        </span>
                        <kbd className="hidden rounded-sm border border-slate-200 px-1.5 text-[11px] font-medium sm:inline dark:border-white/10">
                            {mod} K
                        </kbd>
                    </button>

                    <div className="mt-4 flex flex-wrap items-center gap-2">
                        <Link
                            to="/$tool/$task"
                            params={{ tool: 'json', task: 'format' }}
                            className="btn-primary inline-flex h-10 items-center gap-2 rounded-lg bg-brand-50 px-4 text-sm font-semibold text-brand-700 ring-1 ring-brand-200 ring-inset hover:bg-brand-100 dark:bg-brand-500/10 dark:text-brand-300 dark:ring-brand-500/30 dark:hover:bg-brand-500/20"
                        >
                            <HugeiconsIcon icon={SourceCodeIcon} size={14} />
                            Open the JSON workspace
                        </Link>
                        <Link
                            to="/"
                            hash="tools"
                            activeOptions={{ exact: true, includeHash: true }}
                            className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:border-slate-300 hover:bg-slate-50 dark:border-white/15 dark:bg-transparent dark:text-slate-200 dark:hover:bg-white/5"
                        >
                            Browse all tools
                            <HugeiconsIcon icon={ArrowDown01Icon} size={14} />
                        </Link>
                    </div>

                    <p className="mt-6 flex flex-wrap items-center gap-x-2 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
                        Popular:
                        {POPULAR.map((t) => (
                            <ToolLink
                                key={t.name}
                                tool={t}
                                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-700 hover:border-slate-300 hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
                            >
                                <HugeiconsIcon
                                    icon={t.icon}
                                    size={12}
                                    className={t.icon === SparklesIcon ? 'hint-sparkle' : undefined}
                                />
                                {t.name}
                            </ToolLink>
                        ))}
                    </p>
                </div>

                <HeroDemo />
            </div>
        </section>
    );
}

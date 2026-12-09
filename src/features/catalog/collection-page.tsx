import { AiBadge } from '@/features/ai/ai-badge';
import { isAiTask } from '@/features/ai/ai-tasks';
import { ArrowRight01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { Link } from '@tanstack/react-router';

import { SiteFooter } from '@/components/layout/site-footer';
import { PageHero } from '@/features/api/components/page-art';
import { taskLink } from '@/features/json/tasks/registry';

import { CollectionArt, WorkflowArt, workflowPalettes } from './collection-art';
import {
    COLLECTIONS,
    collectionCount,
    collectionTools,
    featuredTools,
    type CollectionId,
} from './collections';
import { QuickToolCards } from './quick-tool-cards';

function ToolCard({
    tool,
    palette,
    category,
}: {
    tool: ReturnType<typeof collectionTools>[number];
    palette: string;
    category: CollectionId;
}) {
    return (
        <li className="min-w-0">
            <Link
                {...taskLink(tool.task)}
                className="group flex h-full min-w-0 items-center gap-3 rounded-xl border border-slate-200 bg-white p-2 text-slate-900 hover:border-brand-300 hover:shadow-sm focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:outline-none motion-safe:transition-[border-color,box-shadow] dark:border-white/10 dark:bg-zinc-900 dark:text-white dark:hover:border-brand-700"
            >
                <WorkflowArt
                    icon={tool.icon}
                    palette={palette}
                    size="compact"
                    workflow={{ category, task: tool.task, name: tool.name }}
                />
                <div className="flex min-w-0 flex-1 items-start gap-2 py-1 pr-1">
                    <div className="min-w-0 flex-1">
                        <h3 className="flex items-center gap-1.5 text-sm font-semibold">
                            {tool.name}
                            {category !== 'ai' && isAiTask(tool.task) && <AiBadge />}
                        </h3>
                        <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                            {tool.description}
                        </p>
                        {tool.aliases.length > 0 && (
                            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                                Also listed as {tool.aliases.join(', ')}
                            </p>
                        )}
                    </div>
                    <HugeiconsIcon
                        icon={ArrowRight01Icon}
                        size={14}
                        className="mt-1 shrink-0 text-slate-400 group-hover:text-brand-700 motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5 dark:group-hover:text-brand-300"
                    />
                </div>
            </Link>
        </li>
    );
}

export function CollectionPage({ id }: { id: CollectionId }) {
    const category = COLLECTIONS[id];
    const entries = collectionTools(id);
    const paletteByTask = new Map(
        entries.map((tool, index) => [
            tool.task,
            workflowPalettes[index % workflowPalettes.length],
        ]),
    );
    const count = collectionCount(id);
    return (
        <main id="main" className="page-scroll min-h-0 flex-1 overflow-y-auto">
            <div className="grid gap-5" data-enter-group>
                <PageHero
                    className="mb-0"
                    title={category.title}
                    lede={category.description}
                    art={<CollectionArt id={id} />}
                    eyebrow={
                        <Link
                            to="/"
                            hash="tools"
                            className="text-xs font-medium text-brand-700 hover:underline dark:text-brand-300"
                        >
                            Browse categories
                        </Link>
                    }
                    details={
                        <p className="text-sm font-medium text-brand-800 dark:text-brand-300">
                            {count} workflows
                        </p>
                    }
                />
                <section aria-labelledby="featured-workflows">
                    <h2
                        id="featured-workflows"
                        className="text-base font-semibold tracking-tight text-slate-900 dark:text-white"
                    >
                        Featured
                    </h2>
                    <QuickToolCards
                        tools={featuredTools(id, 6).map((tool) => ({
                            task: tool.task,
                            label: tool.name,
                            art: (
                                <WorkflowArt
                                    icon={tool.icon}
                                    palette={paletteByTask.get(tool.task) ?? workflowPalettes[0]}
                                    workflow={{ category: id, task: tool.task, name: tool.name }}
                                />
                            ),
                        }))}
                    />
                </section>
                <section id="all" aria-labelledby="all-workflows" className="space-y-3">
                    <h2
                        id="all-workflows"
                        className="text-sm font-semibold text-slate-950 dark:text-white"
                    >
                        All workflows
                    </h2>
                    <ul className="grid gap-2.5 @xl/workspace:grid-cols-2 @4xl/workspace:grid-cols-3 @6xl/workspace:grid-cols-4">
                        {entries.map((tool) => (
                            <ToolCard
                                key={tool.task}
                                tool={tool}
                                palette={paletteByTask.get(tool.task) ?? workflowPalettes[0]}
                                category={id}
                            />
                        ))}
                    </ul>
                </section>
            </div>
            <SiteFooter withinPage className="pt-5" />
        </main>
    );
}

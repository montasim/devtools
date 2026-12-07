import { StarIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { taskLink, toolOf, type TaskId } from '@/features/json/tasks/registry';
import { cn } from '@/lib/utils';

import { useFavoriteTools } from './favorites';

function FavoriteButton({ task }: { task: TaskId }) {
    const tool = toolOf(task);
    const [favorites, setFavorites] = useFavoriteTools();
    const favorite = favorites.includes(tool.id);

    return (
        <Button
            variant="outline"
            size="icon-sm"
            aria-label={`Favorite ${tool.name}`}
            aria-pressed={favorite}
            title={favorite ? 'Remove from favorites' : 'Add to favorites'}
            onClick={() =>
                setFavorites(
                    favorite ? favorites.filter((id) => id !== tool.id) : [...favorites, tool.id],
                )
            }
            className={cn(
                'absolute top-2.5 right-2.5 dark:bg-zinc-900 dark:hover:bg-zinc-800',
                favorite && 'text-brand-600 dark:text-brand-400 [&_svg]:fill-current',
            )}
        >
            <HugeiconsIcon icon={StarIcon} />
        </Button>
    );
}

export function QuickToolCards({
    tools,
    showFavorites = false,
}: {
    tools: readonly { task: TaskId; label: string; art: ReactNode }[];
    showFavorites?: boolean;
}) {
    return (
        <ul className="mt-3 grid grid-cols-2 gap-2 @xl/workspace:grid-cols-3 @5xl/workspace:grid-cols-6">
            {tools.map(({ task, label, art }) => (
                <li
                    key={task}
                    className="group relative min-w-0 rounded-xl border border-slate-200 bg-white transition-colors hover:border-brand-300 dark:border-white/10 dark:bg-zinc-900 dark:hover:border-brand-500/45"
                >
                    <Link
                        {...taskLink(task)}
                        className="flex h-full min-w-0 flex-col rounded-xl p-1.5 text-sm leading-snug font-medium focus-visible:outline-2 focus-visible:outline-brand-500"
                    >
                        {art}
                        <span className="flex min-h-10 items-center px-1.5 py-2">{label}</span>
                    </Link>
                    {showFavorites && <FavoriteButton task={task} />}
                </li>
            ))}
        </ul>
    );
}

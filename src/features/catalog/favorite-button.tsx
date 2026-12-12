import { StarIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { Button } from '@/components/ui/button';
import { toolOf, type TaskId } from '@/features/json/tasks/registry';
import { cn } from '@/lib/utils';

import { useFavoriteTools } from './favorites';

export function FavoriteButton({ task, className }: { task: TaskId; className?: string }) {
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
                className ?? 'absolute top-2.5 right-2.5 dark:bg-zinc-900 dark:hover:bg-zinc-800',
                favorite && 'text-brand-600 dark:text-brand-400 [&_svg]:fill-current',
            )}
        >
            <HugeiconsIcon icon={StarIcon} />
        </Button>
    );
}

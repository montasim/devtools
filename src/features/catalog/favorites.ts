import type { ToolId } from '@/features/json/tasks/registry';
import { usePreference } from '@/features/utilities/preferences';

const NO_FAVORITES: ToolId[] = [];

export function useFavoriteTools() {
    return usePreference('navigation.favorite-tools', NO_FAVORITES);
}

import { useStoredList } from '@/hooks/use-stored-list';

export function useFavourites() {
    return useStoredList('favourite-tools');
}

import { Notice } from '@/components/ui/state';
import { useHydrated } from '@/hooks/use-hydrated';
import { useStoredList } from '@/hooks/use-stored-list';
import { NEWS, VERSION } from '@/lib/whats-new';
import { useSetting } from '@/stores/settings';

export function HomeNews() {
    const hydrated = useHydrated();
    const wanted = useSetting('General: Show what’s new after an update', true);
    const seen = useStoredList('news-seen');
    if (!hydrated || !wanted || seen.has(VERSION)) return null;
    return (
        <Notice
            title={`What’s new in ${VERSION}`}
            detail={NEWS.map(([title]) => title).join(' · ')}
            onDismiss={() => seen.set([VERSION])}
        />
    );
}

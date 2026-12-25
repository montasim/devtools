import type { ReactNode } from 'react';
import { useNavigate } from '@tanstack/react-router';

import { HeroNews } from '@/components/ui/hero-news';
import { useHydrated } from '@/hooks/use-hydrated';
import { useStoredList } from '@/hooks/use-stored-list';
import { t } from '@/lib/language';
import { NEWS, VERSION } from '@/lib/whats-new';
import { useSetting } from '@/stores/settings';
import { useShellStore } from '@/stores/shell';

export function HomeNews({ children }: { children: ReactNode }) {
    const hydrated = useHydrated();
    const wanted = useSetting('General: Show what’s new after an update', true);
    const returning = useShellStore((state) => state.recentTools.length > 0);
    const seen = useStoredList('news-seen');
    const navigate = useNavigate();
    if (!hydrated || !wanted || !returning || seen.has(VERSION)) return children;
    return (
        <HeroNews
            title={t('What’s new in {{a}}', { a: VERSION })}
            news={NEWS.map(([title, detail, to]) => ({
                title,
                detail,
                onOpen: () => void navigate({ to }),
            }))}
            onSeen={() => seen.set([VERSION])}
        />
    );
}

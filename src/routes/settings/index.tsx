import { createFileRoute } from '@tanstack/react-router';

import { SETTINGS_CATEGORIES } from '@/components/app-pages/settings-data';
import SettingsPage from '@/components/app-pages/settings-page';

export const Route = createFileRoute('/settings/')({
    validateSearch: (search: Record<string, unknown>): { section: string } => ({
        section: SETTINGS_CATEGORIES.some((category) => category.key === search.section)
            ? (search.section as string)
            : 'general',
    }),
    component: SettingsRoute,
});

function SettingsRoute() {
    const { section } = Route.useSearch();
    return <SettingsPage key={section} state={section} />;
}

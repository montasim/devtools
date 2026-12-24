import { createFileRoute } from '@tanstack/react-router';

import SettingsPage from '@/components/app-pages/settings-page';
import { pageHead } from '@/lib/page-head';

export const Route = createFileRoute('/settings/models')({
    head: () => pageHead('AI models'),
    component: () => <SettingsPage state="models" />,
});

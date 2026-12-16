import { createFileRoute } from '@tanstack/react-router';

import SettingsPage from '@/components/app-pages/settings-page';

export const Route = createFileRoute('/settings/models')({
    component: () => <SettingsPage state="models" />,
});

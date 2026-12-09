import { createFileRoute } from '@tanstack/react-router';

import { SettingsPage } from '@/features/settings/settings-page';

/** /settings — choices for this browser: the on-device AI models. */
export const Route = createFileRoute('/settings')({
    head: () => ({
        meta: [{ title: 'Settings · DevTools' }, { name: 'robots', content: 'noindex' }],
    }),
    component: SettingsPage,
});

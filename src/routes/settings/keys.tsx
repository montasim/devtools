import { createFileRoute } from '@tanstack/react-router';

import KeysPage from '@/components/app-pages/keys-page';

export const Route = createFileRoute('/settings/keys')({
    component: () => <KeysPage state="empty" />,
});

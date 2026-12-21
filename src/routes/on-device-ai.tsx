import { createFileRoute } from '@tanstack/react-router';

import BrowsePage from '@/components/app-pages/browse-page';
import { AI_ID } from '@/lib/catalog';

export const Route = createFileRoute('/on-device-ai')({ component: OnDeviceAiRoute });

function OnDeviceAiRoute() {
    return <BrowsePage key={AI_ID} state="ready" groupId={AI_ID} />;
}

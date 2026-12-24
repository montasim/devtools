import { createFileRoute } from '@tanstack/react-router';

import BrowsePage from '@/components/app-pages/browse-page';
import { pageHead } from '@/lib/page-head';
import { AI_ID } from '@/lib/catalog';

export const Route = createFileRoute('/on-device-ai')({
    head: () => pageHead('On-device AI', '/on-device-ai', 'AI tools that run on your own device.'),
    component: OnDeviceAiRoute,
});

function OnDeviceAiRoute() {
    return <BrowsePage key={AI_ID} state="ready" groupId={AI_ID} />;
}

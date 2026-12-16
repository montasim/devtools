import { createFileRoute } from '@tanstack/react-router';

import SharePage from '@/components/app-pages/share-page';

export const Route = createFileRoute('/share')({ component: () => <SharePage state="empty" /> });

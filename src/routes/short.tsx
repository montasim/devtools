import { createFileRoute } from '@tanstack/react-router';

import ShortPage from '@/components/app-pages/short-page';

export const Route = createFileRoute('/short')({ component: () => <ShortPage state="empty" /> });

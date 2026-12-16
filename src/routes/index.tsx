import { createFileRoute } from '@tanstack/react-router';

import HomePage from '@/components/app-pages/home-page';

export const Route = createFileRoute('/')({ component: () => <HomePage state="ready" /> });

import { createFileRoute } from '@tanstack/react-router';

import AiPage from '@/components/app-pages/ai-page';

export const Route = createFileRoute('/ai')({ component: () => <AiPage state="ready" /> });

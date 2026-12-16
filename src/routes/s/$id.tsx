import { createFileRoute } from '@tanstack/react-router';

import SharedPage from '@/components/app-pages/shared-page';

export const Route = createFileRoute('/s/$id')({ component: () => <SharedPage state="ready" /> });

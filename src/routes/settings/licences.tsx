import { createFileRoute } from '@tanstack/react-router';

import LicencesPage from '@/components/app-pages/licences-page';

export const Route = createFileRoute('/settings/licences')({ component: LicencesPage });

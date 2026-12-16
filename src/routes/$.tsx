import { createFileRoute, useLocation } from '@tanstack/react-router';

import ErrorPage from '@/components/app-pages/error-page';

export const Route = createFileRoute('/$')({ component: NotFoundRoute });

function NotFoundRoute() {
    const { pathname } = useLocation();
    return <ErrorPage state="ready" path={pathname} />;
}

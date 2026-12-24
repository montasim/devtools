import { useLocation } from '@tanstack/react-router';

import ErrorPage from '@/components/app-pages/error-page';

export function UnknownAddress() {
    const { pathname } = useLocation();
    return <ErrorPage state="ready" path={pathname} />;
}

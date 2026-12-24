import { type ErrorComponentProps, useLocation } from '@tanstack/react-router';
import { useEffect, useState } from 'react';

import ErrorPage from '@/components/app-pages/error-page';
import { PAGE_PATHS } from '@/lib/app-routes';
import { findTool } from '@/lib/catalog';
import { crashLines, justReloaded, missingFile, reloadOnce } from '@/lib/crash';

export default function CrashPage({
    error,
    whole,
}: Partial<ErrorComponentProps> & { state?: string; whole?: boolean }) {
    const { pathname } = useLocation();
    const updated = missingFile(error);
    const [reloading] = useState(() => updated && !justReloaded());
    useEffect(() => {
        console.error(error);
        if (updated) reloadOnce();
    }, [error, updated]);
    const tool = findTool(/^\/tools\/([a-z0-9-]+)/.exec(pathname)?.[1] ?? '')?.tool;
    const page = Object.entries(PAGE_PATHS).find(
        ([, href]) => href !== '/' && pathname.startsWith(href),
    )?.[0];
    return (
        <ErrorPage
            state={reloading ? 'chunk' : whole ? 'app' : 'err'}
            fault={{
                name: tool?.name ?? page ?? 'This page',
                toolId: tool?.id,
                lines: crashLines(error),
            }}
        />
    );
}

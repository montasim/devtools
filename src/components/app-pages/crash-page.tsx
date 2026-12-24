import { type ErrorComponentProps, useLocation } from '@tanstack/react-router';
import { useEffect } from 'react';

import ErrorPage from '@/components/app-pages/error-page';
import { findTool } from '@/lib/catalog';
import { crashLines, missingFile, reloadOnce } from '@/lib/crash';

export default function CrashPage({
    error,
    whole,
}: Partial<ErrorComponentProps> & { state?: string; whole?: boolean }) {
    const { pathname } = useLocation();
    const updated = missingFile(error);
    useEffect(() => {
        console.error(error);
        if (updated) reloadOnce();
    }, [error, updated]);
    const tool = findTool(/^\/tools\/([a-z0-9-]+)/.exec(pathname)?.[1] ?? '')?.tool.name;
    return (
        <ErrorPage
            state={whole ? 'app' : 'err'}
            fault={{ name: tool ?? 'This page', lines: crashLines(error) }}
        />
    );
}

import { createRootRoute, HeadContent, Outlet, Scripts } from '@tanstack/react-router';
import type { ReactNode } from 'react';

import { AppShell } from '@/components/layout/app-shell';
import { StartupScreen, startupScript } from '@/components/layout/startup-screen';
import { themeScript } from '@/components/layout/theme';
import appCss from '@/styles/app.css?url';

export const Route = createRootRoute({
    head: () => ({
        meta: [
            { charSet: 'utf-8' },
            { name: 'viewport', content: 'width=device-width, initial-scale=1' },
            { name: 'theme-color', content: '#ffffff' },
            { name: 'apple-mobile-web-app-title', content: 'DevTools' },
            { title: 'JSON tools · DevTools' },
            {
                name: 'description',
                content:
                    'Format, validate, compare and convert JSON in your browser. Free, no sign-up.',
            },
        ],
        links: [
            { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
            {
                rel: 'stylesheet',
                href: 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap',
            },
            { rel: 'stylesheet', href: appCss },
            { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' },
            { rel: 'manifest', href: '/manifest.webmanifest' },
            { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
        ],
        scripts: [{ children: themeScript }, { children: startupScript }],
    }),
    component: RootComponent,
});

function RootComponent() {
    return (
        <RootDocument>
            <AppShell>
                <Outlet />
            </AppShell>
        </RootDocument>
    );
}

function RootDocument({ children }: Readonly<{ children: ReactNode }>) {
    return (
        <html lang="en" suppressHydrationWarning>
            <head>
                <HeadContent />
            </head>
            <body>
                <StartupScreen />
                {children}
                <Scripts />
            </body>
        </html>
    );
}

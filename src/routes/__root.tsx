import { createRootRoute, Outlet } from '@tanstack/react-router';
import { useEffect } from 'react';

import { RootFailure } from '@/components/app-pages/root-failure';
import { Document } from '@/components/ui/document';
import { useAppearance } from '@/hooks/use-appearance';
import { useFavicon } from '@/hooks/use-favicon';
import { useStartPage } from '@/hooks/use-start-page';
import { useTheme } from '@/hooks/use-theme';
import { APPEARANCE_SCRIPT } from '@/lib/appearance';
import { EARLY_CLICK_SCRIPT } from '@/lib/early-clicks';
import { LAYOUT_SCRIPT, SAVED_SCRIPT } from '@/lib/first-paint';
import { tidyOnStart } from '@/stores/housekeeping';
import { endIntro, START_SCRIPT } from '@/lib/start-screen';
import { THEME_SCRIPT } from '@/lib/theme-script';
import appCss from '@/styles/app.css?url';

export const Route = createRootRoute({
    head: () => ({
        meta: [
            { charSet: 'utf-8' },
            { name: 'viewport', content: 'width=device-width, initial-scale=1' },
            { title: 'DevTools' },
            { name: 'theme-color', content: '#ffffff' },
        ],
        links: [
            { rel: 'stylesheet', href: appCss },
            { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
            { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
            { rel: 'manifest', href: '/manifest.webmanifest' },
        ],
        scripts: [
            { children: LAYOUT_SCRIPT },
            { children: THEME_SCRIPT },
            { children: APPEARANCE_SCRIPT },
            { children: START_SCRIPT },
            { children: SAVED_SCRIPT },
            { children: EARLY_CLICK_SCRIPT },
        ],
    }),
    component: RootComponent,
    errorComponent: RootFailure,
});

function RootComponent() {
    useTheme();
    useAppearance();
    useFavicon();
    useStartPage();
    useEffect(() => tidyOnStart(), []);
    useEffect(() => endIntro(), []);
    return (
        <Document>
            <Outlet />
        </Document>
    );
}

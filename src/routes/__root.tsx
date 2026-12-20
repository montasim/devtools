import { createRootRoute, Outlet } from '@tanstack/react-router';
import { useEffect } from 'react';

import { Document } from '@/components/ui/document';
import { useAppearance } from '@/hooks/use-appearance';
import { useFavicon } from '@/hooks/use-favicon';
import { useStartPage } from '@/hooks/use-start-page';
import { useTheme } from '@/hooks/use-theme';
import { APPEARANCE_SCRIPT } from '@/lib/appearance';
import { EARLY_CLICK_SCRIPT } from '@/lib/early-clicks';
import { tidyOnStart } from '@/stores/housekeeping';
import { THEME_SCRIPT } from '@/lib/theme-script';
import appCss from '@/styles/app.css?url';

export const Route = createRootRoute({
    head: () => ({
        meta: [
            { charSet: 'utf-8' },
            { name: 'viewport', content: 'width=device-width, initial-scale=1' },
            { title: 'DevTools' },
        ],
        links: [
            { rel: 'stylesheet', href: appCss },
            { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
        ],
        scripts: [
            { children: THEME_SCRIPT },
            { children: APPEARANCE_SCRIPT },
            { children: EARLY_CLICK_SCRIPT },
        ],
    }),
    component: RootComponent,
});

function RootComponent() {
    useTheme();
    useAppearance();
    useFavicon();
    useStartPage();
    useEffect(() => tidyOnStart(), []);
    return (
        <Document>
            <Outlet />
        </Document>
    );
}

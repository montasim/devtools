import { createRootRoute, Outlet } from '@tanstack/react-router';

import { Document } from '@/components/ui/document';
import { useTheme } from '@/hooks/use-theme';
import { THEME_SCRIPT } from '@/lib/theme-script';
import appCss from '@/styles/app.css?url';

export const Route = createRootRoute({
    head: () => ({
        meta: [
            { charSet: 'utf-8' },
            { name: 'viewport', content: 'width=device-width, initial-scale=1' },
            { title: 'DevTools' },
        ],
        links: [{ rel: 'stylesheet', href: appCss }],
        scripts: [{ children: THEME_SCRIPT }],
    }),
    component: RootComponent,
});

function RootComponent() {
    useTheme();
    return (
        <Document>
            <Outlet />
        </Document>
    );
}

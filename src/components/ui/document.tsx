import { HeadContent, Scripts } from '@tanstack/react-router';
import type { ReactNode } from 'react';

import { StartScreen } from '@/components/ui/start-screen';
import { TooltipProvider } from '@/components/ui/tooltip';
import { firstNow, firstSizes, firstZone } from '@/lib/first-paint';

export function Document({ children }: Readonly<{ children: ReactNode }>) {
    return (
        <html
            lang="en"
            data-device={firstSizes() || undefined}
            data-now={firstNow()}
            data-zone={firstZone()}
            suppressHydrationWarning
        >
            <head>
                <HeadContent />
            </head>
            <body>
                <TooltipProvider delayDuration={300}>{children}</TooltipProvider>
                <StartScreen />
                <Scripts />
            </body>
        </html>
    );
}

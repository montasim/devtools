import { HeadContent, Scripts } from '@tanstack/react-router';
import { Direction } from 'radix-ui';
import type { ReactNode } from 'react';

import { StartScreen } from '@/components/ui/start-screen';
import { TooltipProvider } from '@/components/ui/tooltip';
import { firstNow, firstSizes, firstZone } from '@/lib/first-paint';
import { currentDirection, currentLanguage } from '@/lib/language';

export function Document({ children }: Readonly<{ children: ReactNode }>) {
    return (
        <html
            lang={currentLanguage()}
            dir={currentDirection()}
            data-device={firstSizes() || undefined}
            data-now={firstNow()}
            data-zone={firstZone()}
            suppressHydrationWarning
        >
            <head>
                <HeadContent />
            </head>
            <body>
                <Direction.Provider dir={currentDirection()}>
                    <TooltipProvider delayDuration={300}>{children}</TooltipProvider>
                </Direction.Provider>
                <StartScreen />
                <Scripts />
            </body>
        </html>
    );
}

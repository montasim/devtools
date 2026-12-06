import { Coffee02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { Button } from '@/components/ui/button';

export const SUPPORT_URL = 'https://www.supportkori.com/montasim';

export function SupportLink({ iconOnly = false }: { iconOnly?: boolean }) {
    return (
        <Button asChild variant="ghost" size={iconOnly ? 'icon' : 'default'}>
            <a
                href={SUPPORT_URL}
                target="_blank"
                rel="noopener noreferrer"
                title="Support DevTools (opens in a new tab)"
            >
                <HugeiconsIcon icon={Coffee02Icon} size={18} />
                <span className={iconOnly ? 'sr-only' : undefined}>Support</span>
            </a>
        </Button>
    );
}

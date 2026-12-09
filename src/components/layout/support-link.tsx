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
                {/* the collapsed sidebar has room for the icon only */}
                {iconOnly ? (
                    <>
                        <HugeiconsIcon icon={Coffee02Icon} size={18} />
                        <span className="sr-only">Support</span>
                    </>
                ) : (
                    'Support'
                )}
            </a>
        </Button>
    );
}

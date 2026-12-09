import { Settings02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { Link } from '@tanstack/react-router';

import { Button } from '@/components/ui/button';

/** Next to the theme switch: opens /settings (on-device AI models). */
export function SettingsButton({ onClick }: { onClick?: () => void }) {
    return (
        <Button variant="ghost" size="icon" asChild>
            <Link to="/settings" title="Settings" aria-label="Settings" onClick={onClick}>
                <HugeiconsIcon icon={Settings02Icon} size={18} className="hint-scale" />
            </Link>
        </Button>
    );
}

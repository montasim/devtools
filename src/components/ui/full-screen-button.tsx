import { ArrowExpand01Icon, ArrowShrink01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { Button } from './button';

export function FullScreenButton({
    full,
    onToggle,
    label,
}: {
    full: boolean;
    onToggle: () => void;
    label?: string;
}) {
    const action = full ? 'Exit full screen' : 'Full screen';
    const name = label ? `${action}: ${label}` : action;
    return (
        <Button
            type="button"
            variant="primary"
            size="icon-sm"
            onClick={onToggle}
            title={full ? `${name} (Esc)` : name}
            aria-label={name}
            aria-pressed={full}
        >
            <HugeiconsIcon icon={full ? ArrowShrink01Icon : ArrowExpand01Icon} size={14} />
        </Button>
    );
}

import {
    ArrowLeft01Icon,
    ArrowRight01Icon,
    CheckmarkSquare02Icon,
    Copy01Icon,
    Delete02Icon,
    RotateRight01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { Button } from '@/components/ui/button';
import type { PdfOrder } from '@/hooks/use-pdf-order';

export function PdfOrderActions({ order }: { order: PdfOrder }) {
    const chosen = order.chosen.length;
    const all = chosen > 0 && chosen === order.entries.length;
    const actions = [
        { label: 'Move earlier', keys: 'Alt ←', icon: ArrowLeft01Icon, run: () => order.shift(-1) },
        { label: 'Move later', keys: 'Alt →', icon: ArrowRight01Icon, run: () => order.shift(1) },
        { label: 'Turn right', keys: 'R', icon: RotateRight01Icon, run: () => order.turn() },
        { label: 'Duplicate', keys: 'Ctrl D', icon: Copy01Icon, run: order.duplicate },
        { label: 'Delete', keys: 'Delete', icon: Delete02Icon, run: order.remove },
    ];
    return (
        <>
            <Button
                variant="ghost"
                size="icon-sm"
                aria-label={all ? 'Choose no pages' : 'Choose all pages'}
                title={all ? 'Choose no pages' : 'Choose all pages'}
                aria-pressed={all}
                onClick={() => order.chooseAll(!all)}
            >
                <HugeiconsIcon icon={CheckmarkSquare02Icon} />
            </Button>
            {actions.map((action) => (
                <Button
                    key={action.label}
                    variant="ghost"
                    size="icon-sm"
                    aria-label={action.label}
                    title={`${action.label} (${action.keys})`}
                    disabled={!chosen}
                    onClick={action.run}
                >
                    <HugeiconsIcon icon={action.icon} />
                </Button>
            ))}
        </>
    );
}

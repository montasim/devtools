import { CheckmarkSquare02Icon, SquareIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { Checkbox as CheckboxPrimitive } from 'radix-ui';
import type * as React from 'react';

import { cn } from '@/lib/utils';

function Checkbox({
    className,
    look = 'icon',
    ...props
}: React.ComponentProps<typeof CheckboxPrimitive.Root> & { look?: 'icon' | 'box' }) {
    if (look === 'box')
        return (
            <CheckboxPrimitive.Root
                data-slot="checkbox"
                className={cn(
                    'tap-area size-[15px] flex-none cursor-pointer rounded-sm border-[1.5px] border-border-strong outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary data-[state=checked]:border-primary data-[state=checked]:bg-primary',
                    className,
                )}
                {...props}
            />
        );
    return (
        <CheckboxPrimitive.Root
            data-slot="checkbox"
            className={cn(
                'peer group tap-area inline-grid size-[17px] shrink-0 cursor-pointer place-content-center rounded-[4px] bg-transparent text-current outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-45 [&_svg]:size-[17px]',
                className,
            )}
            {...props}
        >
            <HugeiconsIcon
                icon={SquareIcon}
                className="text-border-strong transition-colors group-hover:text-muted-foreground group-data-[state=checked]:hidden"
            />
            <CheckboxPrimitive.Indicator data-slot="checkbox-indicator" className="grid">
                <HugeiconsIcon icon={CheckmarkSquare02Icon} className="text-primary" />
            </CheckboxPrimitive.Indicator>
        </CheckboxPrimitive.Root>
    );
}

export { Checkbox };

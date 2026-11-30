import { Slot, Tooltip as TooltipPrimitive } from 'radix-ui';
import type * as React from 'react';

function TooltipProvider({
    delayDuration = 400,
    ...props
}: React.ComponentProps<typeof TooltipPrimitive.Provider>) {
    return (
        <TooltipPrimitive.Provider
            data-slot="tooltip-provider"
            delayDuration={delayDuration}
            {...props}
        />
    );
}

interface TooltipProps {
    content: React.ReactNode;
    children: React.ReactNode;
    /** Only used for rich (non-text) content. */
    side?: 'top' | 'bottom' | 'left' | 'right';
}

/**
 * A short hint on a control. The prototype uses the browser's own tooltip (`title`), so text hints do
 * too — same delay, same look as the OS. Rich content falls back to a small floating label.
 */
function Tooltip({ content, children, side = 'bottom' }: TooltipProps) {
    if (typeof content === 'string' || typeof content === 'number') {
        return <Slot.Root title={String(content)}>{children}</Slot.Root>;
    }
    return (
        <TooltipPrimitive.Root>
            <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
            <TooltipPrimitive.Portal>
                <TooltipPrimitive.Content
                    side={side}
                    sideOffset={6}
                    className="z-50 max-w-xs rounded-md bg-slate-900 px-2.5 py-1.5 text-xs text-white shadow-lg dark:bg-slate-100 dark:text-slate-900"
                >
                    {content}
                </TooltipPrimitive.Content>
            </TooltipPrimitive.Portal>
        </TooltipPrimitive.Root>
    );
}

export { Tooltip, TooltipProvider };

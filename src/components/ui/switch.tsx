import { Switch as SwitchPrimitive } from 'radix-ui';
import type * as React from 'react';

import { cn } from '@/lib/utils';

/** The spec's on/off switch (`tog`): 32 × 18, brand when on, 14px white knob. */
function Switch({ className, ...props }: React.ComponentProps<typeof SwitchPrimitive.Root>) {
    return (
        <SwitchPrimitive.Root
            data-slot="switch"
            className={cn(
                'inline-flex h-[18px] w-8 shrink-0 items-center rounded-full p-0.5 focus-visible:outline-2 focus-visible:outline-brand disabled:opacity-45 data-[state=checked]:bg-brand data-[state=unchecked]:bg-line-strong',
                className,
            )}
            {...props}
        >
            <SwitchPrimitive.Thumb className="block size-3.5 rounded-full bg-white motion-safe:transition-transform data-[state=checked]:translate-x-3.5" />
        </SwitchPrimitive.Root>
    );
}

export { Switch };

import { Switch as SwitchPrimitive } from 'radix-ui';
import type * as React from 'react';

import { cn } from '@/lib/utils';

function Switch({ className, ...props }: React.ComponentProps<typeof SwitchPrimitive.Root>) {
    return (
        <SwitchPrimitive.Root
            data-slot="switch"
            className={cn(
                'tap-area inline-flex h-[18px] w-8 flex-none cursor-pointer items-center rounded-[9px] bg-border-strong p-0.5 align-middle outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-45 data-[state=checked]:bg-primary',
                className,
            )}
            {...props}
        >
            <SwitchPrimitive.Thumb
                data-slot="switch-thumb"
                className="block size-3.5 rounded-[7px] bg-white transition-transform data-[state=checked]:translate-x-3.5 rtl:data-[state=checked]:-translate-x-3.5"
            />
        </SwitchPrimitive.Root>
    );
}

export { Switch };

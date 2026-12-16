import { ToggleGroup as ToggleGroupPrimitive } from 'radix-ui';
import type * as React from 'react';

import { cn } from '@/lib/utils';

function ToggleGroup({
    className,
    width = 'fit',
    ...props
}: React.ComponentProps<typeof ToggleGroupPrimitive.Root> & {
    width?: 'fit' | 'full' | 'stretch';
}) {
    return (
        <ToggleGroupPrimitive.Root
            data-slot="toggle-group"
            className={cn(
                'inline-flex h-7 overflow-hidden rounded-lg border border-border-strong',
                width === 'full'
                    ? 'w-full [&>*]:flex-1 [&>*]:justify-center'
                    : width === 'stretch'
                      ? 'w-full'
                      : 'w-fit',
                className,
            )}
            {...props}
        />
    );
}

function ToggleGroupItem({
    className,
    ...props
}: React.ComponentProps<typeof ToggleGroupPrimitive.Item>) {
    return (
        <ToggleGroupPrimitive.Item
            data-slot="toggle-group-item"
            className={cn(
                'tap-area inline-flex cursor-pointer items-center gap-1 px-[9px] text-sm whitespace-nowrap text-muted-foreground transition-colors outline-none not-first:border-l not-first:border-border-strong hover:text-foreground focus-visible:bg-secondary disabled:pointer-events-none disabled:opacity-45 data-[state=on]:bg-primary-soft data-[state=on]:font-semibold data-[state=on]:text-primary-text [&_svg]:size-[17px] [&_svg]:shrink-0',
                className,
            )}
            {...props}
        />
    );
}

export { ToggleGroup, ToggleGroupItem };

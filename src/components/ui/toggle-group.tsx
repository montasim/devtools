import { ToggleGroup as ToggleGroupPrimitive } from 'radix-ui';
import { useState } from 'react';
import type * as React from 'react';

import { cn } from '@/lib/utils';
import { said } from '@/lib/language';

function ToggleGroup({
    className,
    width = 'fit',
    ...props
}: React.ComponentProps<typeof ToggleGroupPrimitive.Root> & {
    width?: 'fit' | 'full' | 'stretch';
}) {
    const [own, setOwn] = useState(props.type === 'single' ? props.defaultValue : undefined);
    const root =
        props.type === 'single'
            ? {
                  ...props,
                  value: props.value ?? own ?? '',
                  onValueChange: (next: string) => {
                      if (!next) return;
                      setOwn(next);
                      props.onValueChange?.(next);
                  },
              }
            : props;
    return (
        <ToggleGroupPrimitive.Root
            data-slot="toggle-group"
            className={cn(
                'inline-flex h-7 rounded-lg border border-border-strong phone:h-9',
                width === 'full'
                    ? 'w-full [&>*]:flex-1 [&>*]:justify-center'
                    : width === 'stretch'
                      ? 'w-full phone:[&>*]:flex-1'
                      : 'w-fit flex-none',
                className,
            )}
            {...root}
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
                'tap-area inline-flex min-w-6 cursor-pointer items-center justify-center gap-1 px-[9px] text-sm whitespace-nowrap text-muted-foreground transition-colors outline-none not-first:border-s not-first:border-border-strong first:rounded-s-[7px] last:rounded-e-[7px] hover:text-foreground focus-visible:bg-secondary disabled:pointer-events-none disabled:opacity-45 data-[state=on]:bg-primary-soft data-[state=on]:font-semibold data-[state=on]:text-primary-text [&_svg]:size-[17px] [&_svg]:shrink-0',
                className,
            )}
            {...said(props)}
        />
    );
}

export { ToggleGroup, ToggleGroupItem };

import { ArrowDown01Icon, Tick02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { Select as SelectPrimitive } from 'radix-ui';
import type * as React from 'react';

import { cn } from '@/lib/utils';

const Select = SelectPrimitive.Root;
const SelectValue = SelectPrimitive.Value;

/**
 * The prototype's themed dropdown button: looks like its text field (h-10, slate-200 border, px-3,
 * 40px right padding for the chevron), the chevron turns while open and the button gets a soft
 * brand ring (app.css).
 */
function SelectTrigger({
    className,
    children,
    ...props
}: React.ComponentProps<typeof SelectPrimitive.Trigger>) {
    return (
        <SelectPrimitive.Trigger
            data-slot="select-trigger"
            className={cn(
                'relative inline-flex h-10 items-center rounded-lg border border-slate-200 bg-white pr-10 pl-3 text-left text-sm whitespace-nowrap focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30 focus:outline-hidden dark:border-white/10 dark:bg-zinc-900 [&>span]:truncate',
                className,
            )}
            {...props}
        >
            {children}
            <SelectPrimitive.Icon asChild>
                <HugeiconsIcon
                    icon={ArrowDown01Icon}
                    size={16}
                    className="sel-chevron pointer-events-none absolute top-1/2 right-3 -mt-2 text-slate-400"
                    aria-hidden="true"
                />
            </SelectPrimitive.Icon>
        </SelectPrimitive.Trigger>
    );
}

/** The option list grows out of the button (scale + slide + fade, springy ease); options cascade in (app.css). */
function SelectContent({
    className,
    children,
    position = 'popper',
    ...props
}: React.ComponentProps<typeof SelectPrimitive.Content>) {
    return (
        <SelectPrimitive.Portal>
            <SelectPrimitive.Content
                data-slot="select-content"
                position={position}
                sideOffset={4}
                collisionPadding={8}
                className={cn(
                    'relative z-[60] w-max max-w-[min(90vw,22rem)] min-w-[max(var(--radix-select-trigger-width),12rem)] origin-(--radix-select-content-transform-origin) overflow-hidden rounded-xl border border-slate-200 bg-white text-sm text-slate-800 shadow-2xl outline-none dark:border-white/10 dark:bg-zinc-900 dark:text-slate-100',
                    className,
                )}
                {...props}
            >
                <SelectPrimitive.Viewport className="max-h-72 p-1">
                    {children}
                </SelectPrimitive.Viewport>
            </SelectPrimitive.Content>
        </SelectPrimitive.Portal>
    );
}

/** Option row: highlight on hover/keys, selected in brand with a tick on the right. */
function SelectItem({
    className,
    children,
    ...props
}: React.ComponentProps<typeof SelectPrimitive.Item>) {
    return (
        <SelectPrimitive.Item
            data-slot="select-item"
            className={cn(
                'flex min-h-9 cursor-pointer items-center gap-6 rounded-lg px-3 py-2 outline-none select-none data-[disabled]:pointer-events-none data-[disabled]:opacity-40 data-[highlighted]:bg-slate-100 data-[state=checked]:font-medium data-[state=checked]:text-brand-700 dark:data-[highlighted]:bg-white/5 dark:data-[state=checked]:text-brand-300',
                className,
            )}
            {...props}
        >
            <span className="flex-1 truncate">
                <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
            </span>
            <span className="grid w-4 shrink-0 place-items-center">
                <SelectPrimitive.ItemIndicator className="sel-tick grid place-items-center text-brand-600 dark:text-brand-400">
                    <HugeiconsIcon icon={Tick02Icon} size={16} />
                </SelectPrimitive.ItemIndicator>
            </span>
        </SelectPrimitive.Item>
    );
}

export { Select, SelectContent, SelectItem, SelectTrigger, SelectValue };

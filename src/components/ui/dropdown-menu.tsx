import { DropdownMenu as DropdownMenuPrimitive } from 'radix-ui';
import type * as React from 'react';

import { cn } from '@/lib/utils';

function DropdownMenu(props: React.ComponentProps<typeof DropdownMenuPrimitive.Root>) {
    return <DropdownMenuPrimitive.Root data-slot="dropdown-menu" {...props} />;
}
function DropdownMenuTrigger(props: React.ComponentProps<typeof DropdownMenuPrimitive.Trigger>) {
    return <DropdownMenuPrimitive.Trigger data-slot="dropdown-menu-trigger" {...props} />;
}

/**
 * The prototype's menus (Actions, Download as…, Compare this JSON as…): rounded-xl card with p-1,
 * shadow-2xl, dropping in from the trigger (`menu-in`, 180ms; `menu-in-up` when it opens upwards) and
 * closing instantly. `cascade` makes the items rise in one after another (Download / Compare menus).
 */
function DropdownMenuContent({
    className,
    sideOffset = 6,
    cascade = false,
    ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Content> & { cascade?: boolean }) {
    return (
        <DropdownMenuPrimitive.Portal>
            <DropdownMenuPrimitive.Content
                data-slot="dropdown-menu-content"
                data-cascade={cascade ? '' : undefined}
                sideOffset={sideOffset}
                collisionPadding={12}
                className={cn(
                    'z-50 max-h-(--radix-dropdown-menu-content-available-height) min-w-56 origin-(--radix-dropdown-menu-content-transform-origin) overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 text-sm text-slate-800 shadow-2xl outline-none dark:border-white/10 dark:bg-zinc-900 dark:text-slate-100',
                    className,
                )}
                {...props}
            />
        </DropdownMenuPrimitive.Portal>
    );
}

function DropdownMenuItem({
    className,
    ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Item>) {
    return (
        <DropdownMenuPrimitive.Item
            data-slot="dropdown-menu-item"
            className={cn(
                'relative flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-left outline-none select-none data-[disabled]:pointer-events-none data-[disabled]:opacity-40 data-[highlighted]:bg-slate-100 dark:data-[highlighted]:bg-white/5 [&_svg]:shrink-0 [&_svg:not([class*=text-])]:text-slate-500 [&_svg:not([class*=size-])]:size-4 dark:[&_svg:not([class*=text-])]:text-slate-400',
                className,
            )}
            {...props}
        />
    );
}

function DropdownMenuLabel({
    className,
    ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Label>) {
    return (
        <DropdownMenuPrimitive.Label
            data-slot="dropdown-menu-label"
            className={cn(
                'px-3 pt-2 pb-1 text-[11px] font-semibold tracking-wider text-slate-400 uppercase dark:text-slate-500',
                className,
            )}
            {...props}
        />
    );
}

function DropdownMenuSeparator({
    className,
    ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Separator>) {
    return (
        <DropdownMenuPrimitive.Separator
            data-slot="dropdown-menu-separator"
            className={cn('my-1 h-px bg-slate-100 dark:bg-white/5', className)}
            {...props}
        />
    );
}

function DropdownMenuGroup(props: React.ComponentProps<typeof DropdownMenuPrimitive.Group>) {
    return <DropdownMenuPrimitive.Group data-slot="dropdown-menu-group" {...props} />;
}

export {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
};

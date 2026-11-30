import { Search01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { Command as CommandPrimitive } from 'cmdk';
import type * as React from 'react';

import { cn } from '@/lib/utils';

function Command({ className, ...props }: React.ComponentProps<typeof CommandPrimitive>) {
    return (
        <CommandPrimitive
            data-slot="command"
            className={cn('flex h-full w-full flex-col', className)}
            {...props}
        />
    );
}

/** Search row of the ⌘K dialog: 18px search icon, 56px tall field, Esc hint. */
function CommandInput({
    className,
    ...props
}: React.ComponentProps<typeof CommandPrimitive.Input>) {
    return (
        <div className="flex items-center gap-3 border-b border-slate-200 px-4 dark:border-white/10">
            <HugeiconsIcon icon={Search01Icon} size={18} className="shrink-0 text-slate-400" />
            <CommandPrimitive.Input
                data-slot="command-input"
                className={cn(
                    'h-14 flex-1 bg-transparent text-sm outline-none [&::-webkit-search-cancel-button]:hidden',
                    className,
                )}
                {...props}
            />
            <kbd className="rounded-sm border border-slate-200 px-1.5 text-[11px] text-slate-500 dark:border-white/10">
                Esc
            </kbd>
        </div>
    );
}

function CommandList({ className, ...props }: React.ComponentProps<typeof CommandPrimitive.List>) {
    return (
        <CommandPrimitive.List
            data-slot="command-list"
            className={cn('max-h-[60vh] overflow-auto px-2 pb-2', className)}
            {...props}
        />
    );
}

function CommandEmpty({
    className,
    ...props
}: React.ComponentProps<typeof CommandPrimitive.Empty>) {
    return (
        <CommandPrimitive.Empty
            data-slot="command-empty"
            className={cn('px-3 py-10 text-center text-sm text-slate-500', className)}
            {...props}
        />
    );
}

/** Group heading: 11px uppercase, slate-400; an optional extra (e.g. "See all") sits on the right. */
function CommandGroup({
    className,
    ...props
}: React.ComponentProps<typeof CommandPrimitive.Group>) {
    return (
        <CommandPrimitive.Group
            data-slot="command-group"
            className={cn(
                '[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-slate-400 [&_[cmdk-group-heading]]:uppercase dark:[&_[cmdk-group-heading]]:text-slate-500',
                className,
            )}
            {...props}
        />
    );
}

/** Result row: rounded-lg, px-3 py-2, slate-100 when selected (hover or arrow keys). */
function CommandItem({ className, ...props }: React.ComponentProps<typeof CommandPrimitive.Item>) {
    return (
        <CommandPrimitive.Item
            data-slot="command-item"
            className={cn(
                'group flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 outline-none data-[selected=true]:bg-slate-100 dark:data-[selected=true]:bg-white/5',
                className,
            )}
            {...props}
        />
    );
}

export { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList };

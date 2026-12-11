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
    action,
    ...props
}: React.ComponentProps<typeof CommandPrimitive.Input> & { action?: React.ReactNode }) {
    return (
        <div className="flex shrink-0 items-center gap-3 border-b border-slate-200 bg-slate-50 px-4 dark:border-white/10 dark:bg-zinc-950/40">
            <HugeiconsIcon
                icon={Search01Icon}
                size={18}
                className="shrink-0 text-slate-600 dark:text-slate-300"
            />
            <CommandPrimitive.Input
                data-slot="command-input"
                className={cn(
                    'h-14 min-w-0 flex-1 bg-transparent text-sm text-slate-950 outline-none placeholder:text-slate-600 dark:text-slate-100 dark:placeholder:text-slate-400 [&::-webkit-search-cancel-button]:hidden',
                    className,
                )}
                {...props}
            />
            {action}
            <kbd className="rounded-sm border border-slate-300 bg-white px-1.5 text-[11px] text-slate-700 dark:border-white/15 dark:bg-zinc-900 dark:text-slate-300">
                Esc
            </kbd>
        </div>
    );
}

function CommandList({ className, ...props }: React.ComponentProps<typeof CommandPrimitive.List>) {
    return (
        <CommandPrimitive.List
            data-slot="command-list"
            className={cn(
                'min-h-0 max-h-[60dvh] overflow-y-auto overscroll-contain px-2 pt-2 pb-3 sm:px-3',
                className,
            )}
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
            className={cn(
                'px-3 py-10 text-center text-sm text-slate-700 dark:text-slate-300',
                className,
            )}
            {...props}
        />
    );
}

/** An optional group action such as “See all” sits beside the heading. */
function CommandGroup({
    className,
    ...props
}: React.ComponentProps<typeof CommandPrimitive.Group>) {
    return (
        <CommandPrimitive.Group
            data-slot="command-group"
            className={cn(
                'not-first:mt-3 not-first:border-t not-first:border-slate-200 not-first:pt-2 dark:not-first:border-white/10 [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-2 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:text-slate-700 dark:[&_[cmdk-group-heading]]:text-slate-300',
                className,
            )}
            {...props}
        />
    );
}

/** The selected result uses the same treatment with a pointer or the arrow keys. */
function CommandItem({ className, ...props }: React.ComponentProps<typeof CommandPrimitive.Item>) {
    return (
        <CommandPrimitive.Item
            data-slot="command-item"
            className={cn(
                'group flex cursor-pointer items-center gap-3 rounded-lg border border-transparent px-2.5 py-2.5 outline-none not-first:mt-0.5 sm:px-3 data-[selected=true]:border-brand-400 data-[selected=true]:bg-brand-50 dark:data-[selected=true]:border-brand-500 dark:data-[selected=true]:bg-brand-900/45',
                className,
            )}
            {...props}
        />
    );
}

export { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList };

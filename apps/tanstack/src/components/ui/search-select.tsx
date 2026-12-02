import { ArrowDown01Icon, Search01Icon, Tick02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { Command as CommandPrimitive } from 'cmdk';
import { useState } from 'react';

import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';

/**
 * A bar dropdown with a search field: looks like BarSelect when closed; open, typing filters the
 * options, ↑/↓ move, Enter picks, Esc closes.
 */
export function SearchSelect<T extends string>({
    label,
    value,
    onChange,
    options,
    placeholder = 'Search…',
    empty = 'Nothing matches',
}: {
    label: string;
    value: T;
    onChange: (value: T) => void;
    options: readonly { value: T; label: string }[];
    placeholder?: string;
    empty?: string;
}) {
    const [open, setOpen] = useState(false);
    const current = options.find((o) => o.value === value);
    return (
        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span aria-hidden className="whitespace-nowrap">
                {label}
            </span>
            <Popover open={open} onOpenChange={setOpen}>
                <PopoverTrigger
                    aria-label={label}
                    role="combobox"
                    aria-expanded={open}
                    // Same look as the other bar dropdowns (and the same turning chevron)
                    data-slot="select-trigger"
                    className="relative inline-flex h-8 items-center rounded-lg border border-slate-200 bg-white pr-9 pl-3 text-left text-xs whitespace-nowrap text-slate-800 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30 focus:outline-hidden dark:border-white/10 dark:bg-zinc-900 dark:text-slate-100"
                >
                    <span className="truncate">{current?.label ?? value}</span>
                    <HugeiconsIcon
                        icon={ArrowDown01Icon}
                        size={16}
                        className="sel-chevron pointer-events-none absolute top-1/2 right-3 -mt-2 text-slate-400"
                        aria-hidden="true"
                    />
                </PopoverTrigger>
                <PopoverContent align="end" sideOffset={6} className="w-56 p-0">
                    <CommandPrimitive
                        // Pick by value; search by the option's words
                        value={value}
                        className="flex flex-col"
                    >
                        <div className="flex items-center gap-2 border-b border-slate-200 px-3 dark:border-white/10">
                            <HugeiconsIcon
                                icon={Search01Icon}
                                size={14}
                                className="shrink-0 text-slate-400"
                            />
                            <CommandPrimitive.Input
                                autoFocus
                                placeholder={placeholder}
                                aria-label={`Search ${label.toLowerCase()}`}
                                className="h-9 min-w-0 flex-1 bg-transparent text-xs outline-none placeholder:text-slate-400"
                            />
                        </div>
                        <CommandPrimitive.List className="max-h-64 overflow-y-auto p-1">
                            <CommandPrimitive.Empty className="px-3 py-6 text-center text-xs text-slate-500">
                                {empty}
                            </CommandPrimitive.Empty>
                            {options.map((o) => (
                                <CommandPrimitive.Item
                                    key={o.value}
                                    value={o.value}
                                    keywords={[o.label]}
                                    onSelect={() => {
                                        onChange(o.value);
                                        setOpen(false);
                                    }}
                                    className={cn(
                                        'flex h-8 cursor-pointer items-center gap-2 rounded-md px-2 text-xs text-slate-700 outline-none select-none data-[selected=true]:bg-slate-100 dark:text-slate-200 dark:data-[selected=true]:bg-white/10',
                                        o.value === value &&
                                            'font-medium text-brand-700 dark:text-brand-300',
                                    )}
                                >
                                    <span className="flex-1 truncate">{o.label}</span>
                                    {o.value === value && (
                                        <HugeiconsIcon
                                            icon={Tick02Icon}
                                            size={14}
                                            className="shrink-0 text-brand-600"
                                        />
                                    )}
                                </CommandPrimitive.Item>
                            ))}
                        </CommandPrimitive.List>
                    </CommandPrimitive>
                </PopoverContent>
            </Popover>
        </div>
    );
}

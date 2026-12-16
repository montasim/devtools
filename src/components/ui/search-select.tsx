import { ArrowDown01Icon, Search01Icon, Tick02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { Command as CommandPrimitive } from 'cmdk';
import { Popover as PopoverPrimitive } from 'radix-ui';
import { useState } from 'react';

import { SELECT_TRIGGER } from '@/components/ui/select';
import { cn } from '@/lib/utils';

type Option = { value: string; label: string };

function SearchSelect({
    options,
    defaultValue,
    onValueChange,
    label,
    full,
}: {
    options: Option[];
    defaultValue?: string;
    onValueChange?: (value: string) => void;
    label: string;
    full?: boolean;
}) {
    const [open, setOpen] = useState(false);
    const [value, setValue] = useState(defaultValue ?? options[0]?.value ?? '');
    const chosen = options.find((option) => option.value === value);
    return (
        <PopoverPrimitive.Root open={open} onOpenChange={setOpen}>
            <PopoverPrimitive.Trigger
                type="button"
                role="combobox"
                aria-label={label}
                aria-expanded={open}
                data-slot="select-trigger"
                data-size="default"
                data-state={open ? 'open' : 'closed'}
                className={cn(SELECT_TRIGGER, full ? 'w-full min-w-[120px]' : 'w-fit')}
            >
                <span data-slot="select-value">{chosen?.label}</span>
                <HugeiconsIcon
                    icon={ArrowDown01Icon}
                    strokeWidth={2}
                    className="pointer-events-none size-3.5 text-muted-foreground transition-transform group-data-[state=open]/select:rotate-180"
                />
            </PopoverPrimitive.Trigger>
            <PopoverPrimitive.Portal>
                <PopoverPrimitive.Content
                    align="start"
                    sideOffset={4}
                    className="z-50 w-(--radix-popover-trigger-width) min-w-48 overflow-hidden rounded-xl border border-border bg-popover text-sm text-popover-foreground shadow-[0_18px_50px_rgb(15_23_42/0.22),0_2px_6px_rgb(15_23_42/0.08)] data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"
                >
                    <CommandPrimitive label={label} defaultValue={chosen?.label}>
                        <span className="flex h-9 items-center gap-2 border-b border-border px-2.5">
                            <HugeiconsIcon
                                icon={Search01Icon}
                                className="size-3.5 flex-none text-muted-foreground"
                            />
                            <CommandPrimitive.Input
                                placeholder={`Search ${label.toLowerCase()}`}
                                className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground"
                            />
                        </span>
                        <CommandPrimitive.List className="max-h-64 [scrollbar-width:thin] overflow-y-auto overscroll-contain p-1">
                            <CommandPrimitive.Empty className="px-2 py-3 text-center text-muted-foreground">
                                No match. Try a shorter word.
                            </CommandPrimitive.Empty>
                            {options.map((option) => (
                                <CommandPrimitive.Item
                                    key={option.value}
                                    value={option.label}
                                    onSelect={() => {
                                        setValue(option.value);
                                        onValueChange?.(option.value);
                                        setOpen(false);
                                    }}
                                    className="relative flex min-h-8 cursor-pointer items-center gap-2.5 rounded-[7px] pr-8 pl-2.5 outline-none select-none data-[selected=true]:bg-secondary"
                                >
                                    {option.label}
                                    {option.value === value ? (
                                        <HugeiconsIcon
                                            icon={Tick02Icon}
                                            className="absolute right-2.5 size-4 text-primary"
                                        />
                                    ) : null}
                                </CommandPrimitive.Item>
                            ))}
                        </CommandPrimitive.List>
                    </CommandPrimitive>
                </PopoverPrimitive.Content>
            </PopoverPrimitive.Portal>
        </PopoverPrimitive.Root>
    );
}

export { SearchSelect };

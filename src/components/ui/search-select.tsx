import { ArrowDown01Icon, Search01Icon, Tick02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { Command as CommandPrimitive } from 'cmdk';
import { Popover as PopoverPrimitive } from 'radix-ui';
import { useState } from 'react';

import { SELECT_TRIGGER } from '@/components/ui/select';
import { VoiceSearch } from '@/components/ui/voice-search';
import { cn } from '@/lib/utils';
import { t } from '@/lib/language';

type Option = { value: string; label: string; hint?: string };

function SearchSelect({
    options,
    value: controlled,
    defaultValue,
    onValueChange,
    label,
    full,
    picked,
    placeholder,
}: {
    options: Option[];
    value?: string;
    defaultValue?: string;
    onValueChange?: (value: string) => void;
    label: string;
    full?: boolean;
    picked?: string[];
    placeholder?: string;
}) {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const [own, setValue] = useState(defaultValue ?? options[0]?.value ?? '');
    const value = controlled ?? own;
    const chosen = picked ? undefined : options.find((option) => option.value === value);
    const ticked = (option: Option) =>
        picked ? picked.includes(option.value) : option.value === value;
    return (
        <PopoverPrimitive.Root
            open={open}
            onOpenChange={(next) => {
                setQuery('');
                setOpen(next);
            }}
        >
            <PopoverPrimitive.Trigger
                type="button"
                role="combobox"
                aria-label={t(label)}
                aria-expanded={open}
                data-slot="select-trigger"
                data-size="default"
                data-state={open ? 'open' : 'closed'}
                className={cn(SELECT_TRIGGER, full ? 'w-full min-w-[120px]' : 'w-fit')}
            >
                <span
                    data-slot="select-value"
                    className={chosen ? undefined : 'text-muted-foreground'}
                >
                    {t(chosen?.label) ?? placeholder}
                </span>
                <HugeiconsIcon
                    icon={ArrowDown01Icon}
                    strokeWidth={2}
                    className="pointer-events-none size-3.5 text-muted-foreground transition-transform group-data-[state=open]/select:rotate-180"
                />
            </PopoverPrimitive.Trigger>
            <PopoverPrimitive.Portal>
                <PopoverPrimitive.Content
                    data-slot="search-select-content"
                    align="start"
                    sideOffset={4}
                    className={cn(
                        'z-50 w-[calc(var(--radix-popover-trigger-width)/var(--ui-zoom))] origin-(--radix-popover-content-transform-origin) overflow-hidden rounded-xl border border-border bg-popover text-sm text-popover-foreground shadow-[0_18px_50px_rgb(15_23_42/0.22),0_2px_6px_rgb(15_23_42/0.08)] data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95',
                        options.some((option) => option.hint) ? 'min-w-80' : 'min-w-48',
                    )}
                >
                    <CommandPrimitive label={label} defaultValue={chosen?.label}>
                        <span className="flex h-9 items-center gap-2 border-b border-border px-2.5">
                            <HugeiconsIcon
                                icon={Search01Icon}
                                className="size-3.5 flex-none text-muted-foreground"
                            />
                            <CommandPrimitive.Input
                                value={query}
                                onValueChange={setQuery}
                                placeholder={t('Search {{a}}', { a: label.toLowerCase() })}
                                className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground"
                            />
                            <VoiceSearch
                                value={query}
                                onValueChange={setQuery}
                                label={t('Search {{a}}', { a: label.toLowerCase() })}
                            />
                        </span>
                        <CommandPrimitive.List className="max-h-64 [scrollbar-width:thin] overflow-y-auto overscroll-contain p-1">
                            <CommandPrimitive.Empty className="px-2 py-3 text-center text-muted-foreground">
                                {t('No match. Try a shorter word.')}
                            </CommandPrimitive.Empty>
                            {options.map((option) => (
                                <CommandPrimitive.Item
                                    key={option.value}
                                    value={option.label}
                                    keywords={option.hint ? [option.hint] : undefined}
                                    onSelect={() => {
                                        setValue(option.value);
                                        onValueChange?.(option.value);
                                        if (!picked) setOpen(false);
                                    }}
                                    className="relative flex min-h-8 cursor-pointer items-center gap-2.5 rounded-[7px] py-1 ps-2.5 pe-8 outline-none select-none data-[selected=true]:bg-secondary phone:min-h-10"
                                >
                                    {option.hint ? (
                                        <span className="grid min-w-0 gap-0.5">
                                            <span className="text-foreground">
                                                {t(option.label)}
                                            </span>
                                            <span className="text-xs text-muted-foreground">
                                                {t(option.hint)}
                                            </span>
                                        </span>
                                    ) : (
                                        t(option.label)
                                    )}
                                    {ticked(option) ? (
                                        <HugeiconsIcon
                                            icon={Tick02Icon}
                                            className="absolute end-2.5 size-4 text-primary"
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

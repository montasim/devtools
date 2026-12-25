import { Search01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { cva, type VariantProps } from 'class-variance-authority';
import { Command as CommandPrimitive } from 'cmdk';
import { Popover as PopoverPrimitive } from 'radix-ui';
import { useRef, useState, type ReactNode } from 'react';

import { Command } from '@/components/ui/command';
import { Kbd } from '@/components/ui/kbd';
import { t } from '@/lib/language';

const searchBoxVariants = cva(
    'flex w-full items-center border text-start text-foreground hover:border-border-strong has-[input:focus-visible]:border-primary has-[input:focus-visible]:shadow-[0_0_0_3px_color-mix(in_oklab,var(--primary)_20%,transparent)] motion-safe:transition-[border-color,box-shadow] motion-safe:duration-200',
    {
        variants: {
            placement: {
                sidebar: 'h-7 gap-2 rounded-lg border-border bg-secondary pe-1 ps-2.5 phone:h-9',
                bar: 'h-[34px] gap-2 rounded-lg border-border bg-secondary pe-1.5 ps-2.5 phone:h-9',
                page: 'h-12 scroll-mt-4 gap-2.5 rounded-2xl border-border-strong bg-card pe-3 ps-4 text-[15px] shadow-[0_18px_40px_-26px_rgb(0_0_0/.5)]',
            },
        },
    },
);

const searchFrameVariants = cva('min-w-0 gap-0', {
    variants: {
        placement: {
            sidebar: 'w-full',
            bar: 'ms-auto max-w-[420px] flex-1',
            page: 'mt-2 w-[min(520px,100%)]',
        },
    },
});

export function SearchBox({
    placement,
    label,
    placeholder,
    value,
    onValueChange,
    shortcut,
    voice,
    results,
}: {
    label: string;
    placeholder: string;
    value: string;
    onValueChange: (value: string) => void;
    shortcut?: string;
    voice?: ReactNode;
    results: ReactNode;
} & VariantProps<typeof searchBoxVariants>) {
    const field = useRef<HTMLDivElement>(null);
    const [closed, setClosed] = useState(false);
    const typed = value.trim().length > 0;
    return (
        <PopoverPrimitive.Root open={typed && !closed} onOpenChange={(open) => setClosed(!open)}>
            <Command
                shouldFilter={false}
                loop
                vimBindings={false}
                label={t(label)}
                className={searchFrameVariants({ placement })}
            >
                <PopoverPrimitive.Anchor asChild>
                    <div ref={field} className={searchBoxVariants({ placement })}>
                        <HugeiconsIcon
                            icon={Search01Icon}
                            className="size-4 flex-none text-muted-foreground"
                        />
                        <CommandPrimitive.Input
                            data-slot="search-box"
                            data-placement={placement}
                            aria-label={t(label)}
                            value={value}
                            onValueChange={(next) => {
                                setClosed(false);
                                onValueChange(next);
                            }}
                            placeholder={t(placeholder)}
                            onFocus={() => {
                                setClosed(false);
                                if (placement === 'page' && innerWidth < 640)
                                    field.current?.scrollIntoView({ block: 'start' });
                            }}
                            onKeyDown={(event) => {
                                if (event.key === 'Tab') setClosed(true);
                                if (event.key !== 'Escape') return;
                                event.stopPropagation();
                                if (value) onValueChange('');
                                else event.currentTarget.blur();
                            }}
                            className="h-full min-w-0 flex-1 bg-transparent text-ellipsis outline-none placeholder:text-muted-foreground"
                        />
                        {voice}
                        {shortcut && !typed ? <Kbd className="phone:hidden">{shortcut}</Kbd> : null}
                    </div>
                </PopoverPrimitive.Anchor>
                <PopoverPrimitive.Portal>
                    <PopoverPrimitive.Content
                        aria-label={t('{{a}}: results', { a: label })}
                        data-slot="search-box-results"
                        align="start"
                        sideOffset={6}
                        collisionPadding={12}
                        onOpenAutoFocus={(event) => event.preventDefault()}
                        onCloseAutoFocus={(event) => event.preventDefault()}
                        onMouseDown={(event) => event.preventDefault()}
                        onInteractOutside={(event) => {
                            if (field.current?.contains(event.target as Node))
                                event.preventDefault();
                        }}
                        className="z-50 max-h-(--radix-popover-content-available-height) w-[max(calc(var(--radix-popover-trigger-width)/var(--ui-zoom)),min(480px,calc(var(--screen-width)-24px)))] overflow-y-auto rounded-2xl border border-border-strong bg-popover p-2 text-start text-popover-foreground shadow-[0_30px_60px_-20px_rgb(0_0_0/0.45)] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:data-[state=closed]:animate-out motion-safe:data-[state=closed]:fade-out-0"
                    >
                        {results}
                    </PopoverPrimitive.Content>
                </PopoverPrimitive.Portal>
            </Command>
        </PopoverPrimitive.Root>
    );
}

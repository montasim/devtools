import { Search01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { Command as CommandPrimitive } from 'cmdk';
import type * as React from 'react';

import { Button } from '@/components/ui/button';
import { Kbd } from '@/components/ui/kbd';
import { ToolGlyph } from '@/components/ui/tool-glyph';
import { cn } from '@/lib/utils';
import { said, t } from '@/lib/language';

function Command({ className, ...props }: React.ComponentProps<typeof CommandPrimitive>) {
    return (
        <CommandPrimitive
            data-slot="command"
            className={cn('flex min-h-0 flex-col gap-3 text-base', className)}
            {...said(props)}
        />
    );
}

function CommandInput({
    className,
    hint,
    action,
    voice,
    ...props
}: React.ComponentProps<typeof CommandPrimitive.Input> & {
    hint?: string;
    action?: { icon: IconSvgElement; label: string; active?: boolean; onClick: () => void };
    voice?: React.ReactNode;
}) {
    return (
        <div className="flex h-11 items-center gap-2.5 border-b border-border px-1 text-lg">
            <HugeiconsIcon icon={Search01Icon} className="size-[17px] text-muted-foreground" />
            <CommandPrimitive.Input
                data-slot="command-input"
                className={cn(
                    'min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground',
                    className,
                )}
                {...said(props)}
            />
            {action ? (
                <Button
                    variant="ghost"
                    size="bare"
                    aria-label={t(action.label)}
                    aria-pressed={action.active}
                    title={t(action.label)}
                    onClick={action.onClick}
                    className={cn('flex-none', action.active && 'text-primary')}
                >
                    <HugeiconsIcon icon={action.icon} className="size-[17px]" />
                </Button>
            ) : null}
            {voice}
            {hint ? <Kbd>{hint}</Kbd> : null}
        </div>
    );
}

function CommandList({ className, ...props }: React.ComponentProps<typeof CommandPrimitive.List>) {
    return (
        <CommandPrimitive.List
            data-slot="command-list"
            className={cn('max-h-[440px] overflow-y-auto overscroll-contain', className)}
            {...said(props)}
        />
    );
}

function CommandEmpty({ title, hint }: { title: string; hint: string }) {
    return (
        <CommandPrimitive.Empty
            data-slot="command-empty"
            className="grid p-[26px] text-center text-muted-foreground"
        >
            <strong className="font-semibold text-foreground">{t(title)}</strong>
            {t(hint)}
        </CommandPrimitive.Empty>
    );
}

const GROUP_SCROLL = {
    short: '[&_[cmdk-group-items]]:max-h-[190px]',
    tall: '[&_[cmdk-group-items]]:max-h-[352px]',
};

function CommandGroup({
    className,
    scroll,
    ...props
}: React.ComponentProps<typeof CommandPrimitive.Group> & { scroll?: keyof typeof GROUP_SCROLL }) {
    return (
        <CommandPrimitive.Group
            data-slot="command-group"
            className={cn(
                '[&_[cmdk-group-heading]]:flex [&_[cmdk-group-heading]]:items-center [&_[cmdk-group-heading]]:gap-1.5 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:pt-2.5 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:text-2xs [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:tracking-[0.05em] [&_[cmdk-group-heading]]:text-muted-foreground [&_[cmdk-group-heading]]:uppercase',
                scroll &&
                    `${GROUP_SCROLL[scroll]} [&_[cmdk-group-items]]:overflow-y-auto [&_[cmdk-group-items]]:overscroll-contain`,
                className,
            )}
            {...props}
        />
    );
}

function CommandItem({
    className,
    icon,
    title,
    detail,
    shortcut,
    stacked,
    note,
    hue,
    ...props
}: Omit<React.ComponentProps<typeof CommandPrimitive.Item>, 'children' | 'title'> & {
    icon: IconSvgElement;
    hue?: string;
    title: string;
    detail?: string;
    note?: string;
    shortcut?: string;
    stacked?: boolean;
}) {
    return (
        <CommandPrimitive.Item
            data-slot="command-item"
            className={cn(
                'flex cursor-pointer gap-2.5 rounded-lg p-2 outline-none select-none data-[disabled=true]:pointer-events-none data-[disabled=true]:opacity-45 data-[selected=true]:bg-primary-soft',
                stacked ? 'items-start' : 'items-center',
                className,
            )}
            {...said(props)}
        >
            {hue ? (
                <ToolGlyph icon={icon} hue={hue} />
            ) : (
                <HugeiconsIcon
                    icon={icon}
                    className="size-[17px] flex-none text-muted-foreground"
                />
            )}
            <span className="min-w-0 flex-1">
                <span className="font-medium">{t(title)}</span>
                {detail && stacked ? <br /> : null}
                {detail ? (
                    <span className="text-muted-foreground">
                        {stacked ? '' : ' '}
                        {t(detail)}
                    </span>
                ) : null}
                {note ? (
                    <span className="block truncate text-xs text-muted-foreground">{t(note)}</span>
                ) : null}
            </span>
            {shortcut ? <Kbd>{shortcut}</Kbd> : null}
        </CommandPrimitive.Item>
    );
}

function CommandFooter({
    hints,
    status,
    statusIcon,
}: {
    hints: string[];
    status?: string;
    statusIcon?: IconSvgElement;
}) {
    return (
        <div className="mt-1 flex items-center gap-3.5 border-t border-border px-2.5 pt-1.5 pb-[3px] text-2xs text-muted-foreground">
            {hints.map((hint) => (
                <span key={hint} className="phone:hidden">
                    {t(hint)}
                </span>
            ))}
            <span className="flex-1" />
            {status ? (
                <span>
                    {statusIcon ? (
                        <HugeiconsIcon
                            icon={statusIcon}
                            className="inline-block size-[17px] align-[-2.55px]"
                        />
                    ) : null}{' '}
                    {t(status)}
                </span>
            ) : null}
        </div>
    );
}

export {
    Command,
    CommandEmpty,
    CommandFooter,
    CommandGroup,
    CommandInput,
    CommandItem,
    CommandList,
};

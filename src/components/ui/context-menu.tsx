import { ArrowRight01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { ContextMenu as Menu } from 'radix-ui';
import type * as React from 'react';

import { cn } from '@/lib/utils';

/**
 * Right-click menus as the spec draws them (`.cmenu`): 12px radius, 32px items with a muted icon,
 * the shortcut on the right in mono, sections with a small heading, submenus with a chevron, and
 * a footer line. Built on Radix ContextMenu for keyboard and screen readers.
 */
const ContextMenu = Menu.Root;
const ContextMenuTrigger = Menu.Trigger;
const ContextMenuSub = Menu.Sub;

const panel =
    'z-50 grid min-w-[250px] content-start rounded-xl border border-line bg-surface p-[5px] text-[13px] text-ink shadow-[0_18px_50px_rgb(15_23_42/.22),0_2px_6px_rgb(15_23_42/.08)] motion-safe:data-[state=open]:animate-in motion-safe:data-[state=open]:fade-in-0 motion-safe:data-[state=open]:zoom-in-95';
const item =
    'flex h-8 cursor-default items-center gap-2.5 whitespace-nowrap rounded-[7px] px-2.5 outline-hidden select-none data-[disabled]:opacity-45 data-[highlighted]:bg-surface-2 data-[state=open]:bg-surface-2 [&_svg]:size-[17px] [&_svg]:text-subtle';

function ContextMenuContent({ className, ...props }: React.ComponentProps<typeof Menu.Content>) {
    return (
        <Menu.Portal>
            <Menu.Content className={cn(panel, className)} {...props} />
        </Menu.Portal>
    );
}

function ContextMenuItem({
    icon,
    shortcut,
    children,
    className,
    ...props
}: React.ComponentProps<typeof Menu.Item> & { icon?: React.ReactNode; shortcut?: string }) {
    return (
        <Menu.Item className={cn(item, className)} {...props}>
            {icon}
            <span className="flex-1">{children}</span>
            {shortcut && <span className="font-mono text-xs text-subtle">{shortcut}</span>}
        </Menu.Item>
    );
}

function ContextMenuSubTrigger({
    icon,
    children,
    className,
    ...props
}: React.ComponentProps<typeof Menu.SubTrigger> & { icon?: React.ReactNode }) {
    return (
        <Menu.SubTrigger className={cn(item, className)} {...props}>
            {icon}
            <span className="flex-1">{children}</span>
            <HugeiconsIcon icon={ArrowRight01Icon} />
        </Menu.SubTrigger>
    );
}

function ContextMenuSubContent({
    className,
    ...props
}: React.ComponentProps<typeof Menu.SubContent>) {
    return (
        <Menu.Portal>
            <Menu.SubContent className={cn(panel, className)} {...props} />
        </Menu.Portal>
    );
}

function ContextMenuLabel({ className, ...props }: React.ComponentProps<typeof Menu.Label>) {
    return (
        <Menu.Label
            className={cn('px-2.5 pt-1.5 pb-1 text-[11.5px] text-subtle', className)}
            {...props}
        />
    );
}

function ContextMenuSeparator({ className }: { className?: string }) {
    return <Menu.Separator className={cn('mx-1.5 my-1 h-px bg-line', className)} />;
}

/** The menu's last line: "Shift + right-click for the browser's menu". */
function ContextMenuFooter({ children }: { children: React.ReactNode }) {
    return (
        <div className="mt-1 border-t border-line px-2.5 pt-1.5 pb-[3px] text-[11px] text-subtle">
            {children}
        </div>
    );
}

export {
    ContextMenu,
    ContextMenuContent,
    ContextMenuFooter,
    ContextMenuItem,
    ContextMenuLabel,
    ContextMenuSeparator,
    ContextMenuSub,
    ContextMenuSubContent,
    ContextMenuSubTrigger,
    ContextMenuTrigger,
};

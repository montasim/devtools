import type * as React from 'react';

import { cn } from '@/lib/utils';

/** A bordered card (`.lcard` 10px radius; `result` is the 12px `.rcard` used for answers). */
function Card({
    className,
    result = false,
    ...props
}: React.ComponentProps<'div'> & { result?: boolean }) {
    return (
        <div
            data-slot="card"
            className={cn(
                'flex flex-col gap-1.5 border border-line bg-surface p-3',
                result ? 'grid gap-2.5 rounded-xl' : 'rounded-[10px]',
                className,
            )}
            {...props}
        />
    );
}

/** A tinted note with an icon (`.callout`). */
function Callout({
    icon,
    className,
    children,
    ...props
}: React.ComponentProps<'div'> & { icon?: React.ReactNode }) {
    return (
        <div
            data-slot="callout"
            className={cn(
                'flex items-start gap-2.5 rounded-[10px] border border-line bg-surface-2 px-3 py-2.5 [&_svg]:size-[17px]',
                className,
            )}
            {...props}
        >
            {icon}
            <div className="grid min-w-0 gap-1">{children}</div>
        </div>
    );
}

/** A tool's header bar (`.wh`): 48px, actions on the right after a spacer. */
function WorkspaceHeader({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="workspace-header"
            className={cn(
                'flex h-12 shrink-0 items-center gap-2 whitespace-nowrap border-b border-line px-3',
                className,
            )}
            {...props}
        />
    );
}

/** A page's title row (`.ph2`): 18px title, optional line under it, actions on the right. */
function PageHeader({
    title,
    sub,
    actions,
    className,
}: {
    title: React.ReactNode;
    sub?: React.ReactNode;
    actions?: React.ReactNode;
    className?: string;
}) {
    return (
        <div
            data-slot="page-header"
            className={cn(
                'flex shrink-0 flex-wrap items-center gap-2.5 border-b border-line px-5 py-3.5',
                className,
            )}
        >
            <div className="min-w-0">
                <b className="flex items-center gap-2 text-lg font-semibold">{title}</b>
                {sub && <span className="mt-0.5 block text-[12.5px] text-subtle">{sub}</span>}
            </div>
            <span className="flex-1" />
            {actions}
        </div>
    );
}

/** A small uppercase label over a group (`.slab` in lists, `.gds` in panels). */
function SectionLabel({
    className,
    panel = false,
    ...props
}: React.ComponentProps<'div'> & { panel?: boolean }) {
    return (
        <div
            data-slot="section-label"
            className={cn(
                'shrink-0 text-[11px] font-semibold text-subtle uppercase',
                panel ? 'mt-1 tracking-[.06em]' : 'px-2.5 pt-2.5 pb-1 tracking-[.05em]',
                className,
            )}
            {...props}
        />
    );
}

/** A thin vertical rule between header groups (`.vr`). */
function VDivider({ className }: { className?: string }) {
    return <span aria-hidden className={cn('h-[22px] w-px shrink-0 bg-line', className)} />;
}

export { Callout, Card, PageHeader, SectionLabel, VDivider, WorkspaceHeader };

import { Cancel01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { Dialog as DialogPrimitive } from 'radix-ui';
import type * as React from 'react';

import { cn } from '@/lib/utils';

function Dialog(props: React.ComponentProps<typeof DialogPrimitive.Root>) {
    return <DialogPrimitive.Root data-slot="dialog" {...props} />;
}
function DialogTrigger(props: React.ComponentProps<typeof DialogPrimitive.Trigger>) {
    return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />;
}
function DialogClose(props: React.ComponentProps<typeof DialogPrimitive.Close>) {
    return <DialogPrimitive.Close data-slot="dialog-close" {...props} />;
}

/** Backdrop: slate-950 at 55% with a 2px blur; dims and blurs in, fades out (app.css). */
function DialogOverlay({
    className,
    ...props
}: React.ComponentProps<typeof DialogPrimitive.Overlay>) {
    return (
        <DialogPrimitive.Overlay
            data-slot="dialog-overlay"
            className={cn('fixed inset-0 z-50 bg-[rgb(15_23_42/.45)]', className)}
            {...props}
        />
    );
}

/** The ✕ in the top-right corner, where the prototype's header row puts it (size-8, 24px from the edges). */
function DialogCloseX({ className }: { className?: string }) {
    return (
        <DialogPrimitive.Close
            data-slot="dialog-x"
            className={cn(
                'absolute top-4 right-4 grid size-8 place-items-center rounded-lg text-subtle hover:bg-surface-2 hover:text-ink focus-visible:outline-2 focus-visible:outline-brand [&_svg]:size-[17px]',
                className,
            )}
            aria-label="Close"
        >
            <HugeiconsIcon icon={Cancel01Icon} size={16} />
        </DialogPrimitive.Close>
    );
}

/**
 * The spec's dialog (`.dlg`): 14px radius, p-4, 12% from the top; a bottom sheet on phones. It springs up from slightly below and smaller,
 * unblurring as it lands; its parts cascade in (app.css). `showClose={false}` when the dialog draws its
 * own ✕ (e.g. a header with a border, like Keyboard shortcuts).
 */
function DialogContent({
    className,
    children,
    showClose = true,
    ...props
}: React.ComponentProps<typeof DialogPrimitive.Content> & { showClose?: boolean }) {
    return (
        <DialogPrimitive.Portal>
            <DialogOverlay />
            <DialogPrimitive.Content
                data-slot="dialog-content"
                className={cn(
                    'fixed inset-x-0 bottom-0 z-50 max-h-[calc(100dvh-60px)] overflow-y-auto rounded-t-2xl border border-line-strong bg-surface p-4 text-[13px] text-ink shadow-[0_30px_60px_-20px_rgb(0_0_0/.45)] outline-none sm:inset-x-auto sm:top-[12%] sm:bottom-auto sm:left-1/2 sm:max-h-[84dvh] sm:w-[min(92vw,506px)] sm:-translate-x-1/2 sm:rounded-[14px]',
                    className,
                )}
                {...props}
            >
                {children}
                {showClose && <DialogCloseX />}
            </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
    );
}

/** Icon badge (size-10, rounded-xl, pops with a turn) + title + one-line description, then room for the ✕. */
function DialogHeader({
    icon,
    tone = 'brand',
    className,
    children,
    ...props
}: React.ComponentProps<'div'> & { icon?: React.ReactNode; tone?: 'brand' | 'danger' }) {
    return (
        <div
            data-slot="dialog-header"
            className={cn('flex items-start gap-3 pr-11', className)}
            {...props}
        >
            {icon && (
                <span
                    data-slot="dialog-icon"
                    className={cn(
                        'grid size-10 shrink-0 place-items-center rounded-xl [&_svg:not([class*=size-])]:size-5',
                        tone === 'danger'
                            ? 'bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400'
                            : 'bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-400',
                    )}
                >
                    {icon}
                </span>
            )}
            <div className="min-w-0 flex-1">{children}</div>
        </div>
    );
}

function DialogFooter({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="dialog-footer"
            className={cn('mt-6 flex items-center justify-end gap-2', className)}
            {...props}
        />
    );
}

function DialogTitle({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Title>) {
    return (
        <DialogPrimitive.Title
            data-slot="dialog-title"
            className={cn('text-base font-semibold', className)}
            {...props}
        />
    );
}

function DialogDescription({
    className,
    ...props
}: React.ComponentProps<typeof DialogPrimitive.Description>) {
    return (
        <DialogPrimitive.Description
            data-slot="dialog-description"
            className={cn('text-sm text-slate-500 dark:text-slate-400', className)}
            {...props}
        />
    );
}

export {
    Dialog,
    DialogClose,
    DialogCloseX,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogOverlay,
    DialogTitle,
    DialogTrigger,
};

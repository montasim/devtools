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
            className={cn(
                'fixed inset-0 z-50 bg-[rgb(2_6_23/0.55)] backdrop-blur-[2px]',
                className,
            )}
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
                'absolute top-6 right-6 grid size-8 place-items-center rounded-md text-slate-500 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-brand-500 dark:hover:bg-white/5',
                className,
            )}
            aria-label="Close"
        >
            <HugeiconsIcon icon={Cancel01Icon} size={16} />
        </DialogPrimitive.Close>
    );
}

/**
 * The prototype's <dialog>: rounded-2xl panel with p-6, springs up from slightly below and smaller,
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
                    'fixed top-1/2 left-1/2 z-50 max-h-[calc(100dvh-2em-6px)] w-[min(92vw,506px)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 text-slate-800 shadow-2xl outline-none dark:border-white/10 dark:bg-zinc-900 dark:text-slate-100',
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

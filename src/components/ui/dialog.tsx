import * as React from 'react';
import { cn } from '@/lib/utils';
import { Dialog as DialogPrimitive } from 'radix-ui';
import { cva, type VariantProps } from 'class-variance-authority';

import { Button } from '@/components/ui/button';
import { HugeiconsIcon } from '@hugeicons/react';
import { Cancel01Icon } from '@hugeicons/core-free-icons';
import { said, t } from '@/lib/language';

function Dialog({ ...props }: React.ComponentProps<typeof DialogPrimitive.Root>) {
    return <DialogPrimitive.Root data-slot="dialog" {...props} />;
}

function DialogTrigger({ ...props }: React.ComponentProps<typeof DialogPrimitive.Trigger>) {
    return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...said(props)} />;
}

function DialogPortal({ ...props }: React.ComponentProps<typeof DialogPrimitive.Portal>) {
    return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />;
}

function DialogClose({ ...props }: React.ComponentProps<typeof DialogPrimitive.Close>) {
    return <DialogPrimitive.Close data-slot="dialog-close" {...said(props)} />;
}

function DialogOverlay({
    className,
    ...props
}: React.ComponentProps<typeof DialogPrimitive.Overlay>) {
    return (
        <DialogPrimitive.Overlay
            data-slot="dialog-overlay"
            data-pop="scrim"
            className={cn('fixed inset-0 isolate z-50 bg-[rgb(15_23_42/0.45)]', className)}
            {...props}
        />
    );
}

const dialogContentVariants = cva(
    'fixed z-50 grid gap-3 border border-border-strong bg-popover p-4 text-base text-popover-foreground shadow-[0_30px_60px_-20px_rgb(0_0_0/0.45)] outline-none',
    {
        variants: {
            placement: {
                center: 'top-[12%] left-1/2 w-full max-w-[min(92%,var(--dialog-width,480px))] -translate-x-1/2 rounded-2xl',
                top: 'inset-x-0 top-0 max-h-(--screen-height) rounded-b-2xl',
                bottom: 'inset-x-0 bottom-0 max-h-(--screen-height) rounded-t-2xl',
                left: 'inset-y-0 start-0 w-[min(300px,84%)] grid-rows-[minmax(0,1fr)] rounded-none border-y-0 border-s-0 p-0',
                right: 'inset-y-0 end-0 w-[min(300px,84%)] grid-rows-[minmax(0,1fr)] rounded-none border-y-0 border-e-0 p-0',
            },
            width: { default: '', wide: '[--dialog-width:640px]' },
        },
        defaultVariants: { placement: 'center', width: 'default' },
    },
);

function DialogContent({
    className,
    children,
    placement,
    width,
    showCloseButton = true,
    ...props
}: React.ComponentProps<typeof DialogPrimitive.Content> &
    VariantProps<typeof dialogContentVariants> & {
        showCloseButton?: boolean;
    }) {
    return (
        <DialogPortal>
            <DialogOverlay />
            <DialogPrimitive.Content
                data-slot="dialog-content"
                data-pop={placement ?? 'center'}
                className={cn(dialogContentVariants({ placement, width }), className)}
                {...said(props)}
            >
                {t(children)}
                {showCloseButton && (
                    <DialogPrimitive.Close data-slot="dialog-close" asChild>
                        <Button variant="ghost" className="absolute end-2 top-2" size="icon">
                            <HugeiconsIcon icon={Cancel01Icon} strokeWidth={2} />
                            <span className="sr-only">{t('Close')}</span>
                        </Button>
                    </DialogPrimitive.Close>
                )}
            </DialogPrimitive.Content>
        </DialogPortal>
    );
}

function DialogHeader({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="dialog-header"
            className={cn('flex flex-col gap-2', className)}
            {...said(props)}
        />
    );
}

function DialogFooter({
    className,
    showCloseButton = false,
    children,
    ...props
}: React.ComponentProps<'div'> & {
    showCloseButton?: boolean;
}) {
    return (
        <div
            data-slot="dialog-footer"
            className={cn(
                '-mx-4 -mb-4 flex flex-col-reverse gap-2 rounded-b-xl border-t bg-muted/50 p-4 sm:flex-row sm:justify-end',
                className,
            )}
            {...said(props)}
        >
            {t(children)}
            {showCloseButton && (
                <DialogPrimitive.Close asChild>
                    <Button variant="outline">{t('Close')}</Button>
                </DialogPrimitive.Close>
            )}
        </div>
    );
}

function DialogTitle({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Title>) {
    return (
        <DialogPrimitive.Title
            data-slot="dialog-title"
            className={cn('font-heading text-base leading-none font-medium', className)}
            {...said(props)}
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
            className={cn(
                'text-sm text-muted-foreground *:[a]:underline *:[a]:underline-offset-3 *:[a]:hover:text-foreground',
                className,
            )}
            {...said(props)}
        />
    );
}

export {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogOverlay,
    DialogPortal,
    DialogTitle,
    DialogTrigger,
};

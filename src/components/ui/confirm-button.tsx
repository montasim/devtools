import type { ComponentProps } from 'react';

import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { said, t } from '@/lib/language';

type Confirmation = { title: string; action: string; description?: string };

export function ConfirmButton({
    confirmation,
    onClick,
    ...props
}: ComponentProps<typeof Button> & { confirmation?: Confirmation }) {
    if (!confirmation) return <Button {...said(props)} onClick={onClick} />;
    return (
        <Dialog>
            <DialogTrigger asChild>
                <Button {...said(props)} type="button" />
            </DialogTrigger>
            <DialogContent role="alertdialog" showCloseButton={false}>
                <DialogHeader>
                    <DialogTitle>{t(confirmation.title)}</DialogTitle>
                    {confirmation.description && (
                        <DialogDescription>{t(confirmation.description)}</DialogDescription>
                    )}
                </DialogHeader>
                <DialogFooter>
                    <DialogClose asChild>
                        <Button>{t('Cancel')}</Button>
                    </DialogClose>
                    <DialogClose asChild>
                        <Button variant="destructive" onClick={onClick}>
                            {t(confirmation.action)}
                        </Button>
                    </DialogClose>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

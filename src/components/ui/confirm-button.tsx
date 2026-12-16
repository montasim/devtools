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

type Confirmation = { title: string; action: string; description?: string };

export function ConfirmButton({
    confirmation,
    onClick,
    ...props
}: ComponentProps<typeof Button> & { confirmation?: Confirmation }) {
    if (!confirmation) return <Button {...props} onClick={onClick} />;
    return (
        <Dialog>
            <DialogTrigger asChild>
                <Button {...props} type="button" />
            </DialogTrigger>
            <DialogContent role="alertdialog" showCloseButton={false}>
                <DialogHeader>
                    <DialogTitle>{confirmation.title}</DialogTitle>
                    {confirmation.description && (
                        <DialogDescription>{confirmation.description}</DialogDescription>
                    )}
                </DialogHeader>
                <DialogFooter>
                    <DialogClose asChild>
                        <Button>Cancel</Button>
                    </DialogClose>
                    <DialogClose asChild>
                        <Button variant="destructive" onClick={onClick}>
                            {confirmation.action}
                        </Button>
                    </DialogClose>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

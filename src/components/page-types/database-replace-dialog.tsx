import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { t } from '@/lib/language';

export function DatabaseReplaceDialog({
    onClose,
    onReplace,
}: {
    onClose: () => void;
    onReplace: () => void;
}) {
    return (
        <Dialog open onOpenChange={(next) => !next && onClose()}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>{t('Replace this database?')}</DialogTitle>
                    <DialogDescription>
                        {t('Its tables aren’t saved. Download the database first to keep them.')}
                    </DialogDescription>
                </DialogHeader>
                <DialogFooter>
                    <Button size="sm" onClick={onClose}>
                        {t('Cancel')}
                    </Button>
                    <Button size="sm" variant="primary" onClick={onReplace}>
                        {t('Replace')}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

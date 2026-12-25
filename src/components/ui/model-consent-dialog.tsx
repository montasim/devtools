import { CpuIcon, Download04Icon, LockIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { LanguageChips } from '@/components/ui/language-chips';
import { StripBar } from '@/components/ui/work-card';
import { consentText, type ModelNeed } from '@/lib/model-consent';
import { formatAmount } from '@/lib/work-format';
import { t } from '@/lib/language';

export type ModelDownload = { done: number; total: number; stage?: string; failed?: string };

const MB = 1_000_000;

export const downloadLine = ({ done, total }: ModelDownload) =>
    total > 0
        ? `${formatAmount(done / MB, total / MB, 'MB')} · ${Math.round((done / total) * 100)}%`
        : 'Starting…';

console.assert(
    downloadLine({ done: 31_500_000, total: 63_000_000 }) === '32 of 63 MB · 50%' &&
        downloadLine({ done: 0, total: 0 }) === 'Starting…',
    'download progress reads as megabytes and a percentage',
);

export function ModelConsentDialog({
    needs,
    fallback,
    reason = 'This tool runs a model on your device.',
    progress,
    onHide,
    onDownload,
    onFallback,
    onClose,
}: {
    needs: ModelNeed[];
    fallback?: string;
    reason?: string;
    progress?: ModelDownload;
    onHide?: () => void;
    onDownload: () => void;
    onFallback?: () => void;
    onClose: () => void;
}) {
    const text = consentText(needs);
    return (
        <Dialog open onOpenChange={(open) => (open ? undefined : onClose())}>
            <DialogContent
                role="alertdialog"
                showCloseButton={false}
                onKeyDown={(event) => {
                    if (event.key === 'Enter') event.stopPropagation();
                }}
            >
                <DialogHeader>
                    <DialogTitle>
                        {progress?.failed
                            ? t('The download didn’t finish')
                            : progress
                              ? (progress.stage ??
                                t('Downloading the {{a}}', {
                                    a: needs.map((need) => need.name).join(' and '),
                                }))
                              : t(text.title)}
                    </DialogTitle>
                    <DialogDescription>
                        {progress?.failed
                            ? t('{{a}} Nothing was lost; try again when you’re ready.', {
                                  a: progress.failed,
                              })
                            : progress
                              ? t(
                                    'It stays on this device, so this happens only once. Hiding this keeps it going.',
                                )
                              : t('{{a}} It has to be downloaded first.', { a: reason })}
                    </DialogDescription>
                </DialogHeader>
                <ul className="m-0 grid list-none gap-2 p-0">
                    {needs.map((need) => (
                        <li
                            key={need.id}
                            className="flex items-center gap-3 rounded-lg border border-border bg-secondary/50 px-3 py-2.5"
                        >
                            <HugeiconsIcon
                                icon={CpuIcon}
                                className="size-4 flex-none text-muted-foreground"
                            />
                            <span className="min-w-0 flex-1 truncate text-sm font-medium first-letter:uppercase">
                                {need.name}
                            </span>
                            <span className="flex-none text-xs text-muted-foreground tabular-nums">
                                {need.size}
                            </span>
                        </li>
                    ))}
                </ul>
                {needs.map((need) =>
                    need.languages && !progress ? (
                        <LanguageChips key={need.id} languages={need.languages} limit={10} />
                    ) : null,
                )}
                {progress && !progress.failed ? (
                    <div className="grid gap-1.5">
                        <StripBar
                            fraction={
                                progress.total > 0 && !progress.stage
                                    ? Math.min(1, progress.done / progress.total)
                                    : undefined
                            }
                        />
                        <span
                            role="status"
                            aria-live="polite"
                            className="text-xs text-muted-foreground tabular-nums"
                        >
                            {progress.stage ? t('Almost there') : downloadLine(progress)}
                        </span>
                    </div>
                ) : null}
                <span className="flex items-start gap-2 text-xs text-muted-foreground">
                    <HugeiconsIcon icon={LockIcon} className="mt-px size-3.5 flex-none" />
                    {t(text.detail)}
                </span>
                <DialogFooter>
                    {progress && !progress.failed ? (
                        <Button onClick={onHide ?? onClose}>{t('Hide')}</Button>
                    ) : (
                        <DialogClose asChild>
                            <Button>{t('Not now')}</Button>
                        </DialogClose>
                    )}
                    {fallback && onFallback && !progress ? (
                        <Button onClick={onFallback}>{fallback}</Button>
                    ) : null}
                    {progress && !progress.failed ? null : (
                        <Button variant="primary" onClick={onDownload} autoFocus>
                            <HugeiconsIcon icon={Download04Icon} />
                            {progress?.failed ? t('Try again') : t('Download')}
                        </Button>
                    )}
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

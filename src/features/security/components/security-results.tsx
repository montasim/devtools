import { Alert02Icon, RefreshIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { Button } from '@/components/ui/button';
import { DownloadButton } from '@/features/json/components/download-button';
import { CopyChip } from '@/features/json/components/result/cards-view';
import { FileNameDialog } from '@/features/json/download/file-name-dialog';
import { useDownload } from '@/features/json/download/use-download';
import { cn } from '@/lib/utils';

import type { Operation, Report, ReportCard } from './security-workspace';
import { explainError } from './error-help';
import { DownloadAction } from './security-ui';
import { textFormats } from './text-formats';

/** The other tools' Download menu for a report: its text, its values as JSON, documents, images. */
function reportFormats(report: Report, text: string, filename: string, title: string) {
    return textFormats({
        text,
        file: filename,
        title,
        json: () =>
            JSON.stringify(
                report.cards.map(({ label, text: value, detail, group }) => ({
                    label,
                    value,
                    ...(detail && { detail }),
                    ...(group && { group }),
                })),
                null,
                2,
            ),
    });
}

/** Download (text) + ▾ for every other format, the same split button as the other tools. */
function ReportDownload({ operation, filename }: { operation: Operation; filename: string }) {
    const download = useDownload();
    const { result, text, title } = operation;
    return (
        <>
            <DownloadButton
                formats={result ? reportFormats(result, text, result.file ?? filename, title) : []}
                disabled={!result || !text || operation.busy}
                onPick={download.start}
            />
            <FileNameDialog
                request={download.pending}
                onCancel={download.cancel}
                onConfirm={download.confirm}
            />
        </>
    );
}

export function ResultActions({
    operation,
    filename,
    copyLabel,
}: {
    operation: Operation;
    filename?: string;
    copyLabel?: string;
}) {
    return (
        <>
            {copyLabel && <CopyChip text={operation.text} what={copyLabel} />}
            {filename && <ReportDownload operation={operation} filename={filename} />}
        </>
    );
}

/** What went wrong in plain words and what to try next. Try again shows only for runtime failures: the tool's own messages are about the input, which a rerun won't change. */
export function ToolError({ message, onRetry }: { message: string; onRetry?: () => void }) {
    if (!message) return null;
    const help = explainError(message);
    return (
        <div
            role="alert"
            className="flex items-start gap-3 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-500/25 dark:bg-rose-500/10 dark:text-rose-200"
        >
            <HugeiconsIcon icon={Alert02Icon} size={18} className="mt-px shrink-0" aria-hidden />
            <div className="grid min-w-0 flex-1 gap-1">
                <p className="font-medium">{help.message}</p>
                {help.hint && <p className="text-rose-700 dark:text-rose-200/80">{help.hint}</p>}
                {help.technical && (
                    <details className="text-xs text-rose-700/90 dark:text-rose-200/70">
                        <summary className="cursor-pointer select-none">Details</summary>
                        <p className="mt-1 font-mono break-words">{help.technical}</p>
                    </details>
                )}
                {onRetry && help.technical && (
                    <div className="mt-1">
                        <Button variant="outline" size="sm" onClick={onRetry}>
                            <HugeiconsIcon icon={RefreshIcon} aria-hidden />
                            Try again
                        </Button>
                    </div>
                )}
            </div>
        </div>
    );
}

export function ResultValue({ card, code = false }: { card: ReportCard; code?: boolean }) {
    return (
        <div className="sec-row min-w-0 p-4 hover:bg-slate-50/70 dark:hover:bg-white/[0.02]">
            <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                    <h3 className="text-sm font-medium">{card.label}</h3>
                    {card.detail && (
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            {card.detail}
                        </p>
                    )}
                </div>
                <div className="flex items-center gap-2">
                    {card.text && <CopyChip text={card.text} what={card.label} />}
                    {card.file && <DownloadAction text={card.text} file={card.file} />}
                </div>
            </div>
            {card.text && (
                <pre
                    // A new value settles in (digests change as you type)
                    key={card.text}
                    className={cn(
                        'sec-swap mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-800 dark:text-slate-100',
                        code ? 'break-all font-mono' : 'break-words font-sans',
                    )}
                >
                    {card.text}
                </pre>
            )}
        </div>
    );
}

export const resultDividers = 'divide-y divide-slate-200 dark:divide-white/10';

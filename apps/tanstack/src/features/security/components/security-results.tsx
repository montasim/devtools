import {
    BrowserIcon,
    CodeIcon,
    Doc01Icon,
    File01Icon,
    Image01Icon,
    ImageCompositionIcon,
    Note01Icon,
    Pdf01Icon,
} from '@hugeicons/core-free-icons';

import { DownloadButton } from '@/features/json/components/download-button';
import { CopyChip } from '@/features/json/components/result/cards-view';
import { codePage } from '@/features/json/download/documents';
import { FileNameDialog } from '@/features/json/download/file-name-dialog';
import type { DownloadFormat } from '@/features/json/download/formats';
import { codeSvg, svgToPng } from '@/features/json/download/images';
import { wordDocument } from '@/features/json/download/office';
import { useDownload } from '@/features/json/download/use-download';
import { fileBase } from '@/lib/download';
import { cn } from '@/lib/utils';

import type { Operation, Report, ReportCard } from './security-workspace';
import { DownloadAction } from './security-ui';

const FENCE = '```';
const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

/**
 * The same formats as the other tools' Download menu, for a security report: the text itself
 * (the default), its values as JSON, then documents and images of the text.
 */
function reportFormats(
    report: Report,
    text: string,
    filename: string,
    title: string,
): DownloadFormat[] {
    const base = fileBase(filename);
    const json = JSON.stringify(
        report.cards.map(({ label, text: value, detail, group }) => ({
            label,
            value,
            ...(detail && { detail }),
            ...(group && { group }),
        })),
        null,
        2,
    );
    const page = () => codePage(text, 'text', title, filename);
    return [
        {
            id: 'main',
            group: 'Data',
            label: 'Text file',
            hint: 'The result as shown',
            icon: File01Icon,
            file: filename,
            isDefault: true,
            build: async () => ({ data: text, mime: 'text/plain;charset=utf-8' }),
        },
        {
            id: 'json',
            group: 'Data',
            label: 'JSON',
            hint: 'Every value with its name, for scripts and tools',
            icon: CodeIcon,
            file: `${base}.json`,
            build: async () => ({ data: json, mime: 'application/json' }),
        },
        {
            id: 'md',
            group: 'Documents',
            label: 'Markdown',
            hint: 'In a code block, for READMEs, tickets and PRs',
            icon: Note01Icon,
            file: `${base}.md`,
            build: async () => ({
                data: `${FENCE}\n${text}\n${FENCE}\n`,
                mime: 'text/markdown',
            }),
        },
        {
            id: 'html',
            group: 'Documents',
            label: 'HTML page',
            hint: 'The result as a standalone page',
            icon: BrowserIcon,
            file: `${base}.html`,
            build: async () => ({ data: page(), mime: 'text/html' }),
        },
        {
            id: 'pdf',
            group: 'Documents',
            label: 'PDF',
            hint: 'Prints the result — choose “Save as PDF”',
            icon: Pdf01Icon,
            file: `${base}.pdf`,
            print: page,
        },
        {
            id: 'docx',
            group: 'Documents',
            label: 'Word document',
            hint: 'The result in a .docx',
            icon: Doc01Icon,
            file: `${base}.docx`,
            build: async () => ({
                data: await wordDocument({
                    title,
                    meta: `${filename} · made with DevTools`,
                    code: { text, language: 'text' },
                }),
                mime: DOCX,
            }),
        },
        {
            id: 'png',
            group: 'Images',
            label: 'PNG image',
            hint: 'A picture of the result, for slides and tickets',
            icon: Image01Icon,
            file: `${base}.png`,
            build: async () => ({
                data: await svgToPng(codeSvg(text, 'text', filename)),
                mime: 'image/png',
            }),
        },
        {
            id: 'svg',
            group: 'Images',
            label: 'SVG image',
            hint: 'Sharp at any size, editable in design tools',
            icon: ImageCompositionIcon,
            file: `${base}.svg`,
            build: async () => ({ data: codeSvg(text, 'text', filename), mime: 'image/svg+xml' }),
        },
    ];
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
            {copyLabel && (
                <CopyChip text={operation.text} what={copyLabel} labelClassName="max-sm:hidden" />
            )}
            {filename && <ReportDownload operation={operation} filename={filename} />}
        </>
    );
}

export function ToolError({ message }: { message: string }) {
    if (!message) return null;
    return (
        <p
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-500/25 dark:bg-rose-500/10 dark:text-rose-200"
        >
            {message}
        </p>
    );
}

export function ResultValue({
    card,
    code = false,
    compact = false,
}: {
    card: ReportCard;
    code?: boolean;
    compact?: boolean;
}) {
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
                    {card.text && (
                        <CopyChip text={card.text} what={card.label} iconOnly={compact} />
                    )}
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

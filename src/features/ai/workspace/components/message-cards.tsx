import {
    ArrowRight01Icon,
    Cancel01Icon,
    File01Icon,
    Image01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { Button } from '@/components/ui/button';
import { ACTION_BY_NAME } from '@/features/ai/file-commands/actions';
import { labelOf, settingsText, type Option } from '@/features/ai/file-commands/plan';
import { sizeLabel } from '@/features/image/image';
import { useImageUrl } from '@/features/image/image-viewer';
import { DownloadButton } from '@/features/json/components/download-button';
import { CopyChip } from '@/features/json/components/result/cards-view';
import { FileNameDialog } from '@/features/json/download/file-name-dialog';
import { useDownload } from '@/features/json/download/use-download';
import { PdfPreview } from '@/features/pdf/pdf-preview';
import { downloadFile } from '@/features/security/components/local-file-page';
import { cn } from '@/lib/utils';

import type { Message, PlannedStep } from '../chats';
import { runsInChat } from '../run';

type Plan = Extract<Message, { kind: 'plan' }>;
type Result = Extract<Message, { kind: 'result' }>;

export const CARD_BOX =
    'grid gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-white/5';

/** A stored option, with its action looked up again (actions aren't stored, only their names). */
export const optionOf = (step: PlannedStep, index: number): Option | undefined => {
    const option = step.options[index];
    const action = option && ACTION_BY_NAME.get(option.name);
    return action && { action, settings: option.settings };
};

const isPdf = (file: File) => file.type === 'application/pdf' || /\.pdf$/i.test(file.name);

export function FileChip({ file }: { file: File }) {
    return (
        <span className="inline-flex h-7 max-w-full min-w-0 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-200">
            <HugeiconsIcon
                icon={isPdf(file) ? File01Icon : Image01Icon}
                size={14}
                className="shrink-0"
            />
            <span className="truncate">{file.name}</span>
            <span className="shrink-0 text-slate-500 dark:text-slate-400">
                {sizeLabel(file.size)}
            </span>
        </span>
    );
}

/** What the request seems to ask, with the other close matches, before anything runs. */
export function PlanCard({
    message,
    busy,
    onChoose,
    onRun,
    onCancel,
    onOpen,
}: {
    message: Plan;
    busy: boolean;
    onChoose: (step: number, option: number) => void;
    onRun: () => void;
    onCancel: () => void;
    onOpen: (option: Option) => void;
}) {
    const open = message.state === 'proposed';
    const chosen = message.steps.map((step) => optionOf(step, step.chosen));
    const ready = chosen.every(Boolean);
    const elsewhere = chosen.findIndex((option) => option && !runsInChat(option.action));
    return (
        <div className={cn(CARD_BOX, !open && 'opacity-80')}>
            {message.steps.map((step, index) => {
                const pick = chosen[index];
                return (
                    <div key={index} className="grid gap-2">
                        {message.steps.length > 1 && (
                            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                                Step {index + 1} · “{step.text}”
                            </p>
                        )}
                        {pick ? (
                            <div className="min-w-0">
                                <p className="text-sm font-medium text-slate-900 dark:text-white">
                                    {labelOf(pick)}
                                </p>
                                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                                    {settingsText(pick)}
                                </p>
                            </div>
                        ) : (
                            <p className="text-sm text-slate-700 dark:text-slate-200">
                                {step.fits
                                    ? 'Pick one of these, or describe it differently.'
                                    : 'No action seems to do that. The closest ones:'}
                            </p>
                        )}
                        {open && (
                            <div className="flex flex-wrap items-center gap-2">
                                {pick && (
                                    <span className="text-xs text-slate-600 dark:text-slate-400">
                                        Or:
                                    </span>
                                )}
                                {step.options.map((_, option) => {
                                    const other = optionOf(step, option);
                                    if (!other || option === step.chosen) return null;
                                    return (
                                        <Button
                                            key={other.action.name}
                                            size="sm"
                                            variant="outline"
                                            disabled={busy}
                                            onClick={() => onChoose(index, option)}
                                        >
                                            {labelOf(other)}
                                        </Button>
                                    );
                                })}
                                {pick && (
                                    <Button
                                        size="sm"
                                        variant="ghost"
                                        disabled={busy}
                                        onClick={() => onChoose(index, -1)}
                                    >
                                        None of these
                                    </Button>
                                )}
                            </div>
                        )}
                    </div>
                );
            })}
            {open ? (
                <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 pt-2.5 dark:border-white/10">
                    {elsewhere < 0 ? (
                        <Button
                            size="sm"
                            variant="primary"
                            className="btn-accent"
                            disabled={!ready || busy}
                            onClick={onRun}
                        >
                            {message.steps.length > 1 ? `Run ${message.steps.length} steps` : 'Run'}
                            <HugeiconsIcon icon={ArrowRight01Icon} />
                        </Button>
                    ) : (
                        <Button
                            size="sm"
                            variant="primary"
                            className="btn-accent"
                            disabled={busy}
                            onClick={() => onOpen(chosen[elsewhere]!)}
                        >
                            Open in {labelOf(chosen[elsewhere]!)}
                            <HugeiconsIcon icon={ArrowRight01Icon} />
                        </Button>
                    )}
                    <Button size="sm" variant="ghost" disabled={busy} onClick={onCancel}>
                        Cancel
                    </Button>
                    {elsewhere >= 0 && (
                        <span className="text-xs text-slate-600 dark:text-slate-400">
                            {labelOf(chosen[elsewhere]!)} works in its own tool
                            {message.steps.length > 1 ? '; run the other steps from there.' : '.'}
                        </span>
                    )}
                    {!ready && elsewhere < 0 && (
                        <span className="text-xs text-slate-600 dark:text-slate-400">
                            Pick an action for every step.
                        </span>
                    )}
                </div>
            ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                    {
                        {
                            ran: 'Ran',
                            failed: 'Didn’t finish',
                            cancelled: 'Cancelled',
                            replaced: 'Replaced by your next request',
                            opened: 'Opened in its tool',
                            proposed: '',
                        }[message.state]
                    }
                </p>
            )}
        </div>
    );
}

function ImagePreview({ file }: { file: File }) {
    const url = useImageUrl(file);
    return url ? (
        <img
            src={url}
            alt={`Result: ${file.name}`}
            className="max-h-80 w-auto max-w-full rounded-lg border border-slate-200 bg-white object-contain dark:border-white/10 dark:bg-zinc-900"
        />
    ) : (
        <span className="sk block h-48 w-64 max-w-full rounded-lg" />
    );
}

/** What a run produced: a preview, any report text, and Copy / Download. */
export function ResultCard({ message }: { message: Result }) {
    const download = useDownload();
    const [first] = message.files;
    const labels = message.ran.map((name) => {
        const action = ACTION_BY_NAME.get(name);
        return action ? labelOf({ action, settings: {} }) : name;
    });
    return (
        <div className={CARD_BOX}>
            <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-white" role="status">
                        {message.summary}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                        {labels.join(' → ')}
                    </p>
                </div>
                <div className="flex shrink-0 gap-2">
                    {message.text && (
                        <CopyChip
                            text={message.text}
                            what="the report"
                            iconOnly={false}
                            variant="ghost"
                        />
                    )}
                    {message.files.length > 0 && (
                        <DownloadButton
                            formats={message.files.map((file, index) => ({
                                ...downloadFile(file),
                                id: `${file.name}-${index}`,
                                isDefault: index === 0,
                                label:
                                    message.files.length > 1 ? file.name : downloadFile(file).label,
                            }))}
                            disabled={false}
                            onPick={download.start}
                        />
                    )}
                </div>
            </div>
            {first?.type.startsWith('image/') && <ImagePreview file={first} />}
            {first && isPdf(first) && <PdfPreview file={first} title="Result preview" />}
            {message.text && (
                <pre className="max-h-72 overflow-auto rounded-lg border border-slate-200 bg-white p-3 font-mono text-xs whitespace-pre-wrap text-slate-800 dark:border-white/10 dark:bg-zinc-900 dark:text-slate-200">
                    {message.text}
                </pre>
            )}
            {message.files.length > 1 && (
                <div className="flex flex-wrap gap-2">
                    {message.files.map((file, index) => (
                        <FileChip key={index} file={file} />
                    ))}
                </div>
            )}
            <FileNameDialog
                request={download.pending}
                onCancel={download.cancel}
                onConfirm={download.confirm}
            />
        </div>
    );
}

/** A file waiting in the message box: a thumbnail for an image, a name card for a PDF. */
export function AttachmentTile({ file, onRemove }: { file: File; onRemove: () => void }) {
    const url = useImageUrl(file.type.startsWith('image/') ? file : undefined);
    return (
        <span className="group relative block">
            {file.type.startsWith('image/') ? (
                url ? (
                    <img
                        src={url}
                        alt={file.name}
                        title={`${file.name} · ${sizeLabel(file.size)}`}
                        className="size-14 rounded-xl border border-slate-200 object-cover dark:border-white/10"
                    />
                ) : (
                    <span className="sk block size-14 rounded-xl" />
                )
            ) : (
                <span className="flex h-14 max-w-56 items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 pr-3 pl-2 dark:border-white/10 dark:bg-white/5">
                    <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-rose-500 text-white">
                        <HugeiconsIcon icon={File01Icon} size={18} />
                    </span>
                    <span className="min-w-0">
                        <span className="block truncate text-xs font-medium text-slate-800 dark:text-slate-100">
                            {file.name}
                        </span>
                        <span className="block text-xs text-slate-500 dark:text-slate-400">
                            PDF · {sizeLabel(file.size)}
                        </span>
                    </span>
                </span>
            )}
            <button
                type="button"
                aria-label={`Remove ${file.name}`}
                onClick={onRemove}
                className="absolute -top-1.5 -right-1.5 grid size-5 place-items-center rounded-full bg-slate-900 text-white shadow-sm ring-2 ring-white hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-brand-500 dark:bg-white dark:text-slate-900 dark:ring-zinc-900"
            >
                <HugeiconsIcon icon={Cancel01Icon} size={11} strokeWidth={2.5} />
            </button>
        </span>
    );
}

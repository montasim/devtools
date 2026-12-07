import {
    Camera01Icon,
    CropIcon,
    FileAttachmentIcon,
    LockPasswordIcon,
    PencilEdit01Icon,
    SquareUnlock01Icon,
    ViewIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';

import { cn } from '@/lib/utils';

import { Transfer } from './image-workflow-art';
import type { WorkflowScene } from './workflow-scenes';

const sheet = 'rounded-md border border-current/15 bg-white shadow-sm dark:bg-zinc-900';
const label = 'font-mono text-[11px] leading-tight font-semibold';
const documentActions: Record<string, IconSvgElement> = {
    edit: PencilEdit01Icon,
    view: ViewIcon,
    attachment: FileAttachmentIcon,
    capture: Camera01Icon,
    crop: CropIcon,
};
const securityActions: Record<string, IconSvgElement> = {
    unlock: SquareUnlock01Icon,
    lock: LockPasswordIcon,
};

function Lines({ className }: { className?: string }) {
    return (
        <div className={cn('grid gap-1.5', className)}>
            <span className="h-0.5 rounded-full bg-current/30" />
            <span className="h-0.5 w-3/4 rounded-full bg-current/20" />
            <span className="h-0.5 w-5/6 rounded-full bg-current/20" />
        </div>
    );
}

function Document({ detail, mode }: { detail: string; mode: string }) {
    const action = documentActions[mode];
    return (
        <div className="relative grid h-16 w-24 place-items-center">
            <div
                className={cn(
                    sheet,
                    'relative flex h-14 w-[58px] flex-col justify-center gap-1 px-2',
                )}
            >
                {mode !== 'watermark' && mode !== 'footer' && (
                    <span
                        className={cn(
                            label,
                            'line-clamp-2',
                            mode === 'type' && 'text-base tracking-tight',
                        )}
                    >
                        {detail}
                    </span>
                )}
                <Lines
                    className={
                        mode === 'highlight' || mode === 'form'
                            ? 'rounded bg-current/10 py-0.5'
                            : undefined
                    }
                />
                {mode === 'receipt' && (
                    <span className="border-t border-dashed border-current/25 text-right font-mono text-[9px]">
                        Σ
                    </span>
                )}
                {mode === 'sign' && (
                    <span className="self-end border-b border-current/30 font-serif text-xs italic leading-none">
                        A. Lee
                    </span>
                )}
                {mode === 'redact' && (
                    <span className="absolute inset-x-2 bottom-3 h-2 rounded-sm bg-slate-500 dark:bg-slate-300" />
                )}
                {mode === 'watermark' && (
                    <span
                        className={cn(
                            label,
                            'absolute inset-x-0 top-5 -rotate-20 text-center opacity-55',
                        )}
                    >
                        {detail}
                    </span>
                )}
                {mode === 'header-footer' && (
                    <span className="absolute inset-x-1.5 inset-y-1.5 rounded-sm border-y-2 border-current/25" />
                )}
                {mode === 'footer' && (
                    <span className={cn(label, 'self-end text-[9px]')}>{detail}</span>
                )}
                {mode === 'measure' && (
                    <span className="absolute inset-1 rounded border border-dashed border-current/45" />
                )}
                {mode === 'capture' && (
                    <span className="absolute inset-1 rounded border-2 border-current/40" />
                )}
            </div>
            {action && (
                <span
                    className={cn(
                        sheet,
                        'absolute right-0 bottom-1 grid size-7 place-items-center',
                    )}
                >
                    <HugeiconsIcon icon={action} size={18} strokeWidth={1.7} />
                </span>
            )}
        </div>
    );
}

function Pages({ detail, mode }: { detail: string; mode: string }) {
    const grid = mode === 'grid' || (mode === 'reorder' && detail.split(' ').length === 4);
    return (
        <div
            className={cn(
                'flex items-center justify-center gap-1',
                grid && cn(sheet, 'grid grid-cols-2 p-1'),
                mode === 'split' && 'gap-1.5',
            )}
        >
            {detail.split(' ').map((part, index) => (
                <span
                    key={index}
                    className={cn(
                        sheet,
                        label,
                        'grid h-9 min-w-5 place-items-center px-1',
                        grid && 'h-5 w-7',
                        mode === 'extract' &&
                            (index === 1 ? 'border-dashed opacity-45' : 'bg-current/10'),
                        mode === 'delete' && index === 1 && 'border-dashed opacity-50',
                        mode === 'reorder' && index === 0 && '-translate-y-1 -rotate-8',
                        mode === 'reverse' && index === 2 && 'translate-y-1 rotate-8',
                        mode === 'merge' && index === 2 && 'bg-current/15',
                        mode === 'booklet' && 'h-11 w-9',
                    )}
                >
                    {part}
                </span>
            ))}
        </div>
    );
}

function Table({ detail, mode }: { detail: string; mode: string }) {
    return (
        <div className={cn(sheet, 'w-[90px] overflow-hidden')}>
            <p className={cn(label, 'truncate border-b border-current/15 bg-current/10 px-2 py-1')}>
                {detail}
            </p>
            <div className="grid grid-cols-3 gap-px bg-current/10">
                {Array.from({ length: 9 }, (_, index) => (
                    <span
                        key={index}
                        className={cn(
                            'grid h-2 place-items-center bg-white dark:bg-zinc-900',
                            (mode === 'duplicate'
                                ? index < 6
                                : mode === 'highlight'
                                  ? index % 3 === 1
                                  : mode === 'sort'
                                    ? index < 3
                                    : false) && 'bg-current/15 dark:bg-current/20',
                            mode === 'split' &&
                                index % 3 === 1 &&
                                'border-x border-dashed border-current/40',
                            mode === 'merge' &&
                                index % 3 === 1 &&
                                'bg-current/20 dark:bg-current/25',
                        )}
                    >
                        {!(mode === 'missing' && index % 4 === 0) && (
                            <span className="h-0.5 w-1/2 rounded-full bg-current/30" />
                        )}
                    </span>
                ))}
            </div>
        </div>
    );
}

function Chart({ detail, mode }: { detail: string; mode: string }) {
    const bars =
        mode === 'spread'
            ? [6, 14, 24, 14, 6]
            : mode === 'percentile'
              ? [6, 10, 14, 18, 24]
              : [9, 19, 13, 23, 16];
    return (
        <div className={cn(sheet, 'w-[90px] px-2 py-1')}>
            <p className={cn(label, 'truncate')}>{detail}</p>
            <div className="mt-1 flex h-7 items-end gap-1 border-b border-l border-current/30 px-1">
                {bars.map((height, index) => (
                    <span
                        key={index}
                        style={{ height }}
                        className={cn(
                            'flex-1 rounded-t bg-current/25',
                            mode === 'percentile' && index === 3 && 'bg-current/55',
                        )}
                    />
                ))}
            </div>
        </div>
    );
}

function Code({ detail, output, icon }: { detail: string; output: string; icon: IconSvgElement }) {
    return (
        <div className={cn(sheet, 'w-[102px] overflow-hidden')}>
            <div className="flex h-3 items-center gap-0.5 border-b border-current/10 bg-current/10 px-1.5">
                <span className="size-1 rounded-full bg-current/35" />
                <span className="size-1 rounded-full bg-current/25" />
                <span className="size-1 rounded-full bg-current/15" />
            </div>
            <div className={cn(label, 'grid gap-0.5 px-1.5 py-1')}>
                <span className="flex min-w-0 items-center gap-1">
                    {!output && <HugeiconsIcon icon={icon} size={15} className="shrink-0" />}
                    <span className="truncate">{detail}</span>
                </span>
                {output ? (
                    <span className="truncate opacity-75">{output}</span>
                ) : (
                    <span className="h-0.5 w-3/5 rounded-full bg-current/25" />
                )}
            </div>
        </div>
    );
}

function Audio({ detail, mode }: { detail: string; mode: string }) {
    const waveform =
        mode === 'fade' ? [4, 8, 13, 20, 24, 18, 12, 7, 3] : [7, 13, 9, 20, 26, 16, 8, 14, 5];
    const heights = mode === 'reverse' ? waveform.toReversed() : waveform;
    return (
        <div className={cn(sheet, 'w-[92px] overflow-hidden px-1.5 py-1 text-center')}>
            <div
                className={cn(
                    'relative flex h-7 items-center justify-around gap-0.5 rounded-sm bg-current/5',
                    mode === 'spectrum' &&
                        'items-end bg-gradient-to-t from-brand-200 to-transparent dark:from-brand-900',
                )}
            >
                {heights.map((height, index) => (
                    <span
                        key={index}
                        style={{ height }}
                        className={cn(
                            'w-1.5 rounded-full bg-current/35',
                            index % 2 === 0 && 'bg-current/55',
                        )}
                    />
                ))}
                {['trim', 'join'].includes(mode) && (
                    <span className="absolute inset-y-0 left-1/4 w-1/2 border-x border-dashed border-current bg-current/10" />
                )}
            </div>
            {detail && <p className={cn(label, 'mt-0.5 truncate text-[10px]')}>{detail}</p>}
        </div>
    );
}

export function WorkflowPreview({
    scene: [kind, detail, output = ''],
    icon,
}: {
    scene: WorkflowScene;
    icon: IconSvgElement;
}) {
    const symbol = <HugeiconsIcon icon={icon} size={22} strokeWidth={1.6} className="shrink-0" />;
    const badge = <span className={cn(label, 'line-clamp-2 break-words')}>{detail}</span>;
    let preview;
    switch (kind) {
        case 'transfer':
            preview = <Transfer from={detail} to={output} />;
            break;
        case 'pages':
            preview = <Pages detail={detail} mode={output} />;
            break;
        case 'document':
            preview = <Document detail={detail} mode={output} />;
            break;
        case 'table':
            preview = <Table detail={detail} mode={output} />;
            break;
        case 'chart':
            preview = <Chart detail={detail} mode={output} />;
            break;
        case 'code':
            preview = <Code detail={detail} output={output} icon={icon} />;
            break;
        case 'audio':
            preview = <Audio detail={detail} mode={output} />;
            break;
        case 'text':
            preview = (
                <div className={cn(sheet, 'grid w-[88px] -rotate-3 gap-1.5 px-2 py-1.5')}>
                    {badge}
                    <Lines
                        className={output === 'clean' ? 'rounded bg-current/10 p-0.5' : undefined}
                    />
                </div>
            );
            break;
        case 'design':
            preview = (
                <div className={cn(sheet, 'relative w-[92px] p-1.5')}>
                    <div
                        className={cn(
                            'grid h-7 items-center rounded-sm',
                            output === 'gradient'
                                ? 'bg-gradient-to-r from-brand-100 to-brand-300 dark:from-brand-950 dark:to-brand-700'
                                : 'bg-current/10',
                            output === 'radius' && 'rounded-xl',
                            output === 'shadow' && 'shadow-md',
                            output === 'pick' && 'bg-brand-300 text-brand-950',
                        )}
                    >
                        <span className={cn(label, 'truncate px-1.5')}>{detail}</span>
                    </div>
                    <div className="mt-1 grid grid-cols-4 gap-1">
                        <span className="h-1.5 rounded-sm bg-brand-100 dark:bg-brand-900" />
                        <span className="rounded-sm bg-brand-200 dark:bg-brand-800" />
                        <span className="rounded-sm bg-brand-300 dark:bg-brand-700" />
                        <span className="rounded-sm bg-brand-400 dark:bg-brand-600" />
                    </div>
                </div>
            );
            break;
        case 'file':
            preview = (
                <div
                    className={cn(
                        sheet,
                        'relative flex w-[92px] items-center gap-1.5 rounded-tl-none px-1.5 py-2.5',
                    )}
                >
                    <span className="absolute -top-1.5 -left-px h-1.5 w-7 rounded-t border border-b-0 border-current/20 bg-white dark:bg-zinc-900" />
                    {symbol}
                    <span className="min-w-0">
                        {badge}
                        {output && <span className="block text-[10px] opacity-75">{output}</span>}
                    </span>
                </div>
            );
            break;
        case 'calculate':
            preview = (
                <div className={cn(sheet, 'w-[88px] px-1.5 py-1')}>
                    <span
                        className={cn(
                            label,
                            'block truncate rounded bg-current/10 px-1 py-0.5 text-right',
                        )}
                    >
                        {detail}
                    </span>
                    <span className="mt-1 grid grid-cols-4 gap-1">
                        {['+', '−', '×', '='].map((key) => (
                            <span
                                key={key}
                                className="rounded-sm bg-current/10 text-center font-mono text-[10px]"
                            >
                                {key}
                            </span>
                        ))}
                    </span>
                </div>
            );
            break;
        case 'social':
        case 'video':
            preview = (
                <div
                    className={cn(
                        sheet,
                        'grid h-11 w-[92px] grid-rows-[1fr_auto] overflow-hidden',
                        output === 'story' && 'h-14 w-12',
                        output === 'square' && 'h-14 w-[65px]',
                    )}
                >
                    <div
                        className={cn(
                            'grid place-items-center bg-gradient-to-br from-current/5 to-current/20',
                            output === 'crop' && 'm-1 border border-dashed border-current/45',
                        )}
                    >
                        {symbol}
                    </div>
                    <p
                        className={cn(
                            label,
                            'truncate border-t border-current/15 px-1 text-center text-[9px]',
                            output === 'trim' && 'border-t-2 border-dashed',
                        )}
                    >
                        {detail}
                    </p>
                </div>
            );
            break;
        case 'secure':
            preview = (
                <div
                    className={cn(
                        sheet,
                        'flex min-h-10 w-[96px] items-center gap-1 rounded-xl px-1.5',
                        output === 'restrict' && 'border-dashed border-current/50',
                    )}
                >
                    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-current/10">
                        <HugeiconsIcon
                            icon={securityActions[output] ?? icon}
                            size={22}
                            strokeWidth={1.6}
                        />
                    </span>
                    <span className="min-w-0">{badge}</span>
                </div>
            );
            break;
        case 'symbol':
            preview = (
                <div className={cn(sheet, 'flex w-[92px] items-center gap-1.5 px-1.5 py-2')}>
                    {symbol}
                    <span className="min-w-0">{badge}</span>
                </div>
            );
            break;
    }
    return (
        <div className="grid h-16 w-28 place-items-center" data-task-workflow-art={kind}>
            {preview}
        </div>
    );
}

import { ArrowDown01Icon, Download01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { Fragment } from 'react';

import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { fileExt } from '@/lib/download';
import { cn } from '@/lib/utils';

import type { DownloadFormat } from '../download/formats';

interface DownloadButtonProps {
    formats: DownloadFormat[];
    disabled: boolean;
    onPick: (format: DownloadFormat) => void;
}

/** Items cascade in: 0, 30, 60, 90 then 120ms for the rest. */
const delay = (i: number) => `${Math.min(i, 4) * 30}ms`;

/** Download (the task's own format) + ▾ for every other format that fits this result. Two halves, one outline. */
export function DownloadButton({ formats, disabled, onPick }: DownloadButtonProps) {
    const main = formats[0];
    if (!main) return null;
    // One format: a "more formats" menu would only repeat the button.
    const single = formats.length === 1;
    const formatTrigger = (
        <Button
            variant="primary"
            size="sm"
            className="split-r px-1.5"
            disabled={disabled}
            title="More download formats"
            aria-label="More download formats"
        >
            <HugeiconsIcon icon={ArrowDown01Icon} size={14} className="dl-chevron" />
        </Button>
    );
    return (
        <div className="relative inline-flex">
            <Button
                variant="primary"
                size="icon-sm"
                className={single ? undefined : 'split-l'}
                disabled={disabled}
                onClick={() => onPick(main)}
                title={single ? 'Download .' + fileExt(main.file) : 'Download result'}
                aria-label="Download"
            >
                <HugeiconsIcon icon={Download01Icon} size={14} className="nudge nudge-down" />
            </Button>
            {single ? null : disabled ? (
                formatTrigger
            ) : (
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>{formatTrigger}</DropdownMenuTrigger>
                    <DropdownMenuContent
                        id="dl-menu"
                        align="end"
                        aria-label="Download as"
                        className="max-h-[min(560px,var(--radix-dropdown-menu-content-available-height))] w-72 border-slate-200 bg-white p-1 text-xs text-slate-700 dark:border-white/10 dark:bg-zinc-900 dark:text-slate-200"
                    >
                        {formats.map((f, i) => (
                            <Fragment key={f.id}>
                                {(i === 0 || f.group !== formats[i - 1].group) && (
                                    <DropdownMenuLabel
                                        className={cn(
                                            'px-3 pb-1 text-slate-400 dark:text-slate-500',
                                            i
                                                ? 'mt-1 border-t border-slate-100 pt-2.5 dark:border-white/5'
                                                : 'pt-2',
                                        )}
                                    >
                                        {f.group}
                                    </DropdownMenuLabel>
                                )}
                                <DropdownMenuItem
                                    data-dl={i}
                                    onSelect={() => onPick(f)}
                                    title={f.hint}
                                    className="gap-2.5 px-3 py-2 data-[highlighted]:bg-slate-100 dark:data-[highlighted]:bg-white/5 [&_svg]:text-slate-500 dark:[&_svg]:text-slate-400"
                                    style={{ animationDelay: delay(i) }}
                                >
                                    <HugeiconsIcon icon={f.icon} size={14} />
                                    <span className="min-w-0 flex-1">
                                        <span className="flex items-center gap-2">
                                            {f.label}
                                            {i === 0 && (
                                                <span className="rounded-[4px] bg-slate-100 px-1 text-[10px] font-medium text-slate-500 dark:bg-white/10 dark:text-slate-400">
                                                    Default
                                                </span>
                                            )}
                                        </span>
                                    </span>
                                    <code className="shrink-0 font-mono text-[11px] text-slate-400">
                                        .{fileExt(f.file)}
                                    </code>
                                </DropdownMenuItem>
                            </Fragment>
                        ))}
                    </DropdownMenuContent>
                </DropdownMenu>
            )}
        </div>
    );
}

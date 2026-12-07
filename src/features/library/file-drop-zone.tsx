import { ArrowDown01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useRef, useState, type DragEvent, type ReactNode } from 'react';

import { formatBytes } from '@/features/json/engine/inspect';
import { cn } from '@/lib/utils';

export function formatImportLimit(bytes: number) {
    if (bytes % 1024 ** 3 === 0) return `${bytes / 1024 ** 3} GB`;
    if (bytes % 1_000_000 === 0) return `${bytes / 1_000_000} MB`;
    return formatBytes(bytes).replace('.00 ', ' ');
}

export const FILE_DROP_ZONE =
    'group flex min-w-0 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 px-4 py-5 text-center text-sm transition-colors hover:border-brand-400 hover:bg-brand-50/40 focus-visible:outline-2 focus-visible:outline-brand-500 data-[over=true]:border-brand-500 data-[over=true]:bg-brand-50 dark:border-white/15 dark:hover:bg-brand-500/5 dark:data-[over=true]:bg-brand-500/10';

const IMAGE_EXTENSION = /^\.(?:apng|avif|bmp|gif|heic|heif|ico|jfif|jpe?g|jxl|png|svg|tiff?|webp)$/;

function ImportArt({ image }: { image: boolean }) {
    return (
        <span
            aria-hidden="true"
            data-import-art={image ? 'image' : 'file'}
            className="ak-art pointer-events-none relative isolate block h-20 w-36 text-brand-600 dark:text-brand-300"
        >
            <span className="absolute inset-x-0 inset-y-1 rounded-[50%] bg-brand-100/60 [mask-image:radial-gradient(ellipse,black_40%,transparent_72%)] dark:bg-brand-500/15" />
            <span className="absolute inset-x-6 bottom-1 h-2 rounded-[100%] bg-current opacity-10" />
            <span className="absolute inset-x-8 bottom-2 h-7 rounded-lg border border-brand-200 bg-brand-50 shadow-sm dark:border-brand-600/40 dark:bg-zinc-800" />
            <span className="absolute inset-x-10 bottom-5 h-3 -translate-y-px rounded bg-brand-200/80 dark:bg-brand-500/25" />
            <span
                className={cn(
                    'absolute top-1 motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-data-[over=true]:translate-y-2',
                    image ? 'left-8' : 'left-11',
                )}
            >
                <span className={cn('ak-float relative block h-12', image ? 'w-16' : 'w-10')}>
                    <span className="absolute inset-0 translate-x-2 rotate-12 rounded-md border border-brand-200 bg-brand-50 dark:border-brand-500/35 dark:bg-zinc-800" />
                    <span className="absolute inset-0 flex -rotate-8 flex-col gap-1.5 rounded-md border border-brand-200 bg-white p-2 shadow-sm dark:border-brand-500/40 dark:bg-zinc-900">
                        {image ? (
                            <span className="relative h-full overflow-hidden rounded-sm bg-brand-100 dark:bg-brand-950">
                                <span className="absolute top-1 right-2 size-2 rounded-full bg-brand-300" />
                                <span className="absolute inset-x-0 bottom-0 h-5 bg-current opacity-65 [clip-path:polygon(0_85%,30%_20%,51%_65%,70%_40%,100%_100%,0_100%)]" />
                            </span>
                        ) : (
                            <>
                                <span className="h-1 w-3 rounded-full bg-current opacity-80" />
                                <span className="h-1 w-full rounded-full bg-current opacity-25" />
                                <span className="h-1 w-3/4 rounded-full bg-current opacity-25" />
                            </>
                        )}
                    </span>
                </span>
            </span>
            <span className="absolute top-5 right-7 grid size-6 place-items-center rounded-full border border-brand-200 bg-white shadow-sm group-data-[over=true]:bg-brand-100 dark:border-brand-500/35 dark:bg-zinc-900 dark:group-data-[over=true]:bg-brand-950">
                <HugeiconsIcon icon={ArrowDown01Icon} size={14} />
            </span>
            <span className="absolute inset-x-8 bottom-2 flex h-4 items-center justify-center rounded-b-lg border border-brand-200 bg-brand-50 dark:border-brand-600/40 dark:bg-zinc-800">
                <span className="h-0.5 w-4 rounded-full bg-current opacity-40" />
            </span>
        </span>
    );
}

type FileDropZoneProps = {
    prompt: string;
    hint?: ReactNode;
    compact?: boolean;
    className?: string;
    disabled?: boolean;
    accept?: string;
    onDropFiles?: (files: FileList) => void;
} & (
    | { htmlFor: string; multiple?: never; onChooseFiles?: never }
    | {
          htmlFor?: never;
          multiple?: boolean;
          onChooseFiles: (files: File[]) => void;
      }
);

export function FileDropZone({
    prompt,
    hint,
    compact,
    className,
    htmlFor,
    accept,
    multiple,
    onChooseFiles,
    disabled,
    onDropFiles,
}: FileDropZoneProps) {
    const [over, setOver] = useState(false);
    const picker = useRef<HTMLInputElement>(null);
    const acceptedTypes = (accept ?? '')
        .toLowerCase()
        .split(',')
        .map((type) => type.trim())
        .filter(Boolean);
    const imageOnly =
        acceptedTypes.length > 0 &&
        acceptedTypes.every((type) => type.startsWith('image/') || IMAGE_EXTENSION.test(type));
    const dragProps = {
        'data-over': over && !disabled,
        onDragOver: (event: DragEvent) => {
            if (!event.dataTransfer.types.includes('Files')) return;
            event.preventDefault();
            if (!disabled) setOver(true);
        },
        onDragLeave: (event: DragEvent) => {
            if (
                !(event.relatedTarget instanceof Node) ||
                !event.currentTarget.contains(event.relatedTarget)
            )
                setOver(false);
        },
        onDrop: (event: DragEvent) => {
            setOver(false);
            if (!event.dataTransfer.files.length) return;
            event.preventDefault();
            if (disabled || onDropFiles) event.stopPropagation();
            if (!disabled) onDropFiles?.(event.dataTransfer.files);
        },
    };
    const classes = cn(
        FILE_DROP_ZONE,
        'disabled:cursor-not-allowed disabled:opacity-50',
        compact && 'flex-row justify-start rounded-lg px-2 py-0 text-left',
        className,
    );
    const content = (
        <>
            {compact ? (
                <span className="relative block h-8 w-12 shrink-0">
                    <span className="absolute top-1/2 left-1/2 -translate-1/2 scale-[0.38]">
                        <ImportArt image={imageOnly} />
                    </span>
                </span>
            ) : (
                <ImportArt image={imageOnly} />
            )}
            <span>
                <span className="font-medium text-slate-900 dark:text-white">{prompt}</span> or{' '}
                <span className="font-medium text-brand-600 underline underline-offset-2 dark:text-brand-400">
                    browse
                </span>
            </span>
            {hint && <span className="text-xs text-slate-500 dark:text-slate-400">{hint}</span>}
        </>
    );
    return htmlFor ? (
        <label htmlFor={htmlFor} className={classes} {...dragProps}>
            {content}
        </label>
    ) : (
        <>
            <input
                ref={picker}
                type="file"
                hidden
                accept={accept}
                multiple={multiple}
                disabled={disabled}
                onChange={(event) => {
                    const files = Array.from(event.currentTarget.files ?? []);
                    event.currentTarget.value = '';
                    if (files.length) onChooseFiles?.(files);
                }}
            />
            <button
                type="button"
                disabled={disabled}
                onClick={() => picker.current?.click()}
                className={classes}
                {...dragProps}
            >
                {content}
            </button>
        </>
    );
}

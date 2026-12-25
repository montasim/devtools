import { DragDropVerticalIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { cva, type VariantProps } from 'class-variance-authority';
import type { KeyboardEvent, ReactNode } from 'react';

import { useZoomScale } from '@/hooks/use-zoom';
import { cn } from '@/lib/utils';
import { t } from '@/lib/language';

type Children = { children: ReactNode };

const pageThumbVariants = cva(
    'grid content-start gap-1 rounded-[3px] border border-border-strong bg-white px-[7px] py-2',
    {
        variants: {
            size: {
                sm: 'h-[72px] w-[54px]',
                md: 'h-[88px] w-[66px]',
                fill: 'aspect-[3/4] w-full',
            },
        },
        defaultVariants: { size: 'md' },
    },
);

const thumbWidths = { sm: 'w-[54px]', md: 'w-[66px]', fill: 'w-full' };

const MOVED_PAGE = 'application/x-moved-page';

const THUMB_LINES = ['70%', '100%', '85%', '60%', '100%'];

function PageThumb({
    number,
    size,
    selected,
    onSelect,
    accent,
    lines = 4,
    marked,
    rotation = 0,
    preview,
    caption,
    onMove,
    onKeys,
}: VariantProps<typeof pageThumbVariants> & {
    caption?: string;
    onMove?: { index: number; to: (from: number, to: number) => void };
    preview?: ReactNode;
    rotation?: 0 | 90 | 180 | 270;
    number: number;
    selected?: boolean;
    onSelect?: (through: boolean) => void;
    onKeys?: (event: KeyboardEvent) => void;
    accent?: string;
    lines?: number;
    marked?: boolean;
}) {
    const Tag = onSelect ? 'button' : 'div';
    return (
        <Tag
            type={onSelect ? 'button' : undefined}
            aria-label={onSelect ? (t(caption) ?? t('Page {{a}}', { a: number })) : undefined}
            aria-pressed={onSelect ? selected : undefined}
            onClick={onSelect ? (event) => onSelect(event.shiftKey) : undefined}
            onKeyDown={onKeys}
            draggable={Boolean(onMove)}
            onDragStart={
                onMove
                    ? (event) => {
                          event.dataTransfer.setData(MOVED_PAGE, String(onMove.index));
                          event.dataTransfer.effectAllowed = 'move';
                      }
                    : undefined
            }
            onDragOver={
                onMove
                    ? (event) => {
                          if (!event.dataTransfer.types.includes(MOVED_PAGE)) return;
                          event.preventDefault();
                          event.dataTransfer.dropEffect = 'move';
                      }
                    : undefined
            }
            onDrop={
                onMove
                    ? (event) => {
                          const from = event.dataTransfer.getData(MOVED_PAGE);
                          if (!from) return;
                          event.preventDefault();
                          event.stopPropagation();
                          onMove.to(Number(from), onMove.index);
                      }
                    : undefined
            }
            className={cn(
                'grid w-full content-start justify-items-center gap-1 text-2xs text-muted-foreground',
                onMove && 'cursor-grab active:cursor-grabbing',
            )}
        >
            <div
                aria-current={selected ? 'true' : undefined}
                className={cn(
                    preview
                        ? cn(
                              'relative overflow-hidden rounded-[3px] border border-border-strong bg-white',
                              thumbWidths[size ?? 'md'],
                          )
                        : pageThumbVariants({ size }),
                    selected && 'outline-2 outline-offset-2 outline-primary',
                )}
                style={{
                    borderTop: accent ? `4px solid ${accent}` : undefined,
                    rotate: rotation ? `${rotation}deg` : undefined,
                    scale: preview && rotation % 180 ? '0.7' : undefined,
                    transition: 'rotate 200ms, scale 200ms',
                }}
            >
                {preview}
                {(preview ? [] : THUMB_LINES.slice(0, lines)).map((width, index) => (
                    <i
                        key={index}
                        className="block h-[3px] rounded-[1px] bg-[#cbd5e1]"
                        style={{ width }}
                    />
                ))}
                {marked && !preview ? (
                    <i className="block h-[3px] w-1/2 rounded-[1px] bg-[#111]" />
                ) : null}
                {marked && preview ? (
                    <i className="absolute end-1 top-1 size-2 rounded-full bg-[#ef4444]" />
                ) : null}
            </div>
            {caption ? <span className="max-w-full truncate">{t(caption)}</span> : number}
        </Tag>
    );
}

function PageStrip({ size, children }: { size: 'sm' | 'md' } & Children) {
    return (
        <div
            className={cn(
                'grid flex-none content-start justify-items-center gap-3 overflow-auto border-e border-border bg-card px-2 py-3',
                size === 'sm' ? 'w-[90px]' : 'w-[110px]',
            )}
        >
            {t(children)}
        </div>
    );
}

const documentPageVariants = cva(
    'grid content-start gap-[7px] bg-white text-[#1e293b] shadow-[0_2px_10px_rgb(0_0_0/0.15)]',
    {
        variants: {
            size: {
                phone: 'h-[360px] w-[260px] p-[18px]',
                tablet: 'h-[560px] w-[400px] p-[30px]',
                desktop: 'h-[560px] w-[460px] p-[30px]',
                sheet: 'w-[400px] gap-2 p-[26px] text-[11.5px]',
                'sheet-sm': 'w-[320px] gap-2 p-[26px] text-[11.5px]',
                blank: 'h-[480px] w-[380px] content-center justify-items-center p-[26px] text-[#94a3b8]',
            },
        },
        defaultVariants: { size: 'desktop' },
    },
);

function DocumentPage({
    size,
    serif,
    children,
}: VariantProps<typeof documentPageVariants> & { serif?: boolean } & Children) {
    const scale = useZoomScale();
    return (
        <div
            className={cn(
                documentPageVariants({ size }),
                serif ? 'font-serif' : 'font-output',
                'origin-top transition-[scale] duration-200',
            )}
            style={{ scale: scale === 1 ? undefined : String(scale) }}
        >
            {children}
        </div>
    );
}

const documentTitleVariants = cva('font-semibold', {
    variants: { size: { lg: 'text-[18px]', md: 'text-[15px]' } },
    defaultVariants: { size: 'md' },
});

function DocumentTitle({ size, children }: VariantProps<typeof documentTitleVariants> & Children) {
    return <b className={documentTitleVariants({ size })}>{children}</b>;
}

function DocumentLine({
    label,
    value,
    total,
    ink,
    multiline,
}: {
    label: ReactNode;
    value: ReactNode;
    total?: boolean;
    multiline?: boolean;
    ink?: { size: number; color: string };
}) {
    return (
        <div
            className={cn(
                'flex justify-between gap-2',
                total && 'border-t border-[#cbd5e1] pt-1.5 font-bold',
            )}
            style={
                ink
                    ? {
                          fontSize: `${Math.min(40, Math.max(6, ink.size * 0.8))}px`,
                          color: ink.color,
                      }
                    : undefined
            }
        >
            <span className="min-w-0 break-words">{t(label)}</span>
            <span
                className={cn(
                    'min-w-0 text-end break-words',
                    multiline ? 'whitespace-pre-wrap' : 'flex-none tabular-nums',
                )}
            >
                {value}
            </span>
        </div>
    );
}

function DocumentLines({ children }: Children) {
    return <div className="grid gap-[5px] border-t border-[#cbd5e1] pt-2">{children}</div>;
}

function MissingMark({ children, color }: Children & { color?: string }) {
    return (
        <span
            data-slot="missing-mark"
            className="w-max max-w-full truncate rounded-sm border-[1.5px] border-dashed border-[#f59e0b] bg-[#fffaeb] px-1.5 py-1 text-[#93370d]"
            style={color ? { borderColor: color, color } : undefined}
        >
            {t(children)}
        </span>
    );
}

function PageWatermark({
    text,
    size,
    angle,
    opacity,
    color,
}: {
    text: string;
    size: number;
    angle: number;
    opacity: number;
    color: string;
}) {
    return (
        <div className="grid h-24 place-items-center overflow-hidden" aria-label={t('Watermark')}>
            <span
                className="font-bold whitespace-nowrap"
                style={{
                    fontSize: `${Math.min(72, Math.max(6, size * 0.6))}px`,
                    rotate: `${-angle}deg`,
                    opacity: Math.min(1, Math.max(0.01, opacity / 100)),
                    color,
                }}
            >
                {text}
            </span>
        </div>
    );
}

function TextLines({ count }: { count: number }) {
    return (
        <>
            {Array.from({ length: count }, (_, index) => (
                <i
                    key={index}
                    className="block h-1.5 rounded-xs bg-[#cbd5e1]"
                    style={{ width: `${60 + ((index * 37) % 40)}%` }}
                />
            ))}
        </>
    );
}

function RedactedLine() {
    return (
        <div className="flex items-center gap-1.5">
            <i className="block h-1.5 w-[30%] rounded-xs bg-[#cbd5e1]" />
            <span className="h-3 w-[34%] rounded-xs bg-[#111]" />
        </div>
    );
}

function MarkedArea() {
    return (
        <div className="h-3 w-[58%] rounded-xs border-2 border-dashed border-[#ef4444] bg-[rgb(239_68_68/0.12)]" />
    );
}

function PageLayers({ base, top, opacity }: { base: ReactNode; top: ReactNode; opacity: number }) {
    return (
        <div className="grid *:col-start-1 *:row-start-1">
            {base}
            <div style={{ opacity: Math.min(1, Math.max(0, opacity / 100)) }}>{top}</div>
        </div>
    );
}

function FileOrderList({ children }: Children) {
    return <div className="grid gap-1.5">{t(children)}</div>;
}

function FileOrderItem({ colour, name, detail }: { colour: string; name: string; detail: string }) {
    return (
        <div className="flex items-center gap-2">
            <HugeiconsIcon icon={DragDropVerticalIcon} className="size-[17px] cursor-grab" />
            <span className="size-2.5 rounded-[2px]" style={{ background: colour }} />
            <span className="flex-1 text-foreground">{name}</span>
            <span>{t(detail)}</span>
        </div>
    );
}

export {
    DocumentLine,
    DocumentLines,
    DocumentPage,
    MissingMark,
    PageWatermark,
    DocumentTitle,
    FileOrderItem,
    FileOrderList,
    MarkedArea,
    PageStrip,
    PageLayers,
    PageThumb,
    RedactedLine,
    TextLines,
};

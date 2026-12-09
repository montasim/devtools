import {
    ArrowExpand01Icon,
    Camera01Icon,
    CropIcon,
    CursorTextIcon,
    PencilEdit01Icon,
    Rotate01Icon,
    Search01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';

import type { TaskId } from '@/features/json/tasks/registry';
import { cn } from '@/lib/utils';

import type { COLLECTION_ENTRIES } from './collection-entries';

type Scene = readonly [kind: keyof typeof scenes, detail?: string, output?: string];
type ImageTask = (typeof COLLECTION_ENTRIES.images)[number][0];

const artwork = {
    'image-workflow-photo-editor': ['editor'],
    'image-workflow-screenshot-studio': ['window', 'browser'],
    'image-compress': ['transfer', '4 MB', '800K'],
    'image-convert': ['transfer', 'PNG', 'AVIF'],
    'image-resize': ['resize'],
    'image-workflow-crop': ['crop'],
    'image-workflow-rotate': ['rotate'],
    'image-exif': ['document', 'EXIF'],
    'image-metadata-clean': ['transfer', 'EXIF', '✓'],
    'image-workflow-optimize': ['transfer', '2 MB', 'WebP'],
    'image-workflow-batch-resize': ['batch', '↗'],
    'image-workflow-batch-convert': ['batch', 'WebP'],
    'image-workflow-batch-compress': ['batch', 'KB'],
    'image-redact': ['photo', 'redact'],
    'image-workflow-pixelate-region': ['photo', 'pixel-region'],
    'image-workflow-split': ['tiles', 'split'],
    'image-workflow-combine': ['tiles', 'join'],
    'image-contact-sheet': ['tiles', 'contact'],
    'image-palette': ['palette'],
    'image-workflow-dimensions': ['resize', 'px'],
    'image-workflow-compare': ['photo', 'compare'],
    'image-workflow-watermark': ['photo', 'watermark'],
    'image-workflow-filters': ['palette', 'filters'],
    'image-workflow-effects': ['photo', 'effects'],
    'image-workflow-grayscale': ['photo', 'grayscale'],
    'image-workflow-sepia': ['photo', 'sepia'],
    'image-workflow-invert': ['photo', 'invert'],
    'image-workflow-duotone': ['photo', 'duotone'],
    'image-workflow-posterize': ['photo', 'posterize'],
    'image-workflow-threshold': ['photo', 'threshold'],
    'image-workflow-emboss': ['photo', 'emboss'],
    'image-workflow-edges': ['photo', 'edges'],
    'image-workflow-sketch': ['photo', 'sketch'],
    'image-workflow-halftone': ['photo', 'halftone'],
    'image-workflow-pixelate': ['photo', 'pixelate'],
    'image-workflow-colorize': ['photo', 'colorize'],
    'image-workflow-vignette': ['photo', 'vignette'],
    'image-workflow-grain': ['photo', 'grain'],
    'image-workflow-blur': ['photo', 'blur'],
    'image-workflow-sharpen': ['photo', 'sharp'],
    'image-workflow-gamma': ['photo', 'gamma'],
    'image-workflow-hue': ['photo', 'hue'],
    'image-workflow-solarize': ['photo', 'solarize'],
    'design-color-blindness': ['palette', 'vision'],
    'image-workflow-viewer': ['photo', 'viewer'],
    'image-workflow-batch-transform': ['batch', '↻ ↗'],
    'image-workflow-flip': ['photo', 'flip'],
    'image-workflow-batch-rotate': ['batch', '↻'],
    'image-workflow-batch-crop': ['batch', '1:1'],
    'image-workflow-frame': ['photo', 'frame'],
    'image-workflow-rounded': ['photo', 'rounded'],
    'image-workflow-circle': ['photo', 'circle'],
    'image-workflow-stitch-vertical': ['tiles', 'vertical'],
    'image-workflow-stitch-horizontal': ['tiles', 'horizontal'],
    'image-workflow-browser-frame': ['window', 'address'],
    'image-workflow-macos-frame': ['window', 'mac'],
    'image-workflow-windows-frame': ['window', 'windows'],
    'image-workflow-phone-frame': ['window', 'phone'],
    'image-workflow-laptop-frame': ['window', 'laptop'],
    'image-workflow-jpg-to-png': ['transfer', 'JPG', 'PNG'],
    'image-workflow-png-to-jpg': ['transfer', 'PNG', 'JPG'],
    'image-workflow-jpg-to-webp': ['transfer', 'JPG', 'WebP'],
    'image-workflow-png-to-webp': ['transfer', 'PNG', 'WebP'],
    'image-workflow-webp-to-jpg': ['transfer', 'WebP', 'JPG'],
    'image-workflow-webp-to-png': ['transfer', 'WebP', 'PNG'],
    'image-workflow-avif-to-jpg': ['transfer', 'AVIF', 'JPG'],
    'image-workflow-avif-to-png': ['transfer', 'AVIF', 'PNG'],
    'image-workflow-bmp-to-png': ['transfer', 'BMP', 'PNG'],
    'image-workflow-gif-to-png': ['transfer', 'GIF', 'PNG'],
    'image-workflow-gif-maker': ['transfer', '▸▸', 'GIF'],
    'image-favicon': ['icons', '★'],
    'design-letter-favicon': ['icons', 'Aa'],
    'image-workflow-ico': ['transfer', 'PNG', 'ICO'],
    'image-workflow-app-icons': ['icons', '▦'],
    'image-workflow-cutout': ['photo', 'transparent'],
    'image-workflow-upscale': ['transfer', '1×', '2×'],
    'image-workflow-portrait-blur': ['photo', 'blur'],
    'image-workflow-ocr': ['document', 'Aa'],
    'image-workflow-remove-background': ['photo', 'transparent'],
    'image-workflow-remove-white': ['photo', 'remove-white'],
    'image-workflow-signature': ['document', '✍'],
    'image-workflow-green-screen': ['photo', 'green-screen'],
    'social-meme': ['photo', 'meme'],
    'social-caption-image': ['photo', 'caption'],
    'image-workflow-add-text': ['photo', 'text'],
    'image-to-ascii': ['document', 'ASCII'],
    'design-sprite-sheet': ['tiles', 'sprites'],
    'design-placeholder': ['photo', 'placeholder'],
    'b64-from-file': ['transfer', 'IMG', 'b64'],
    'image-batch': ['batch', 'ZIP'],
    'pdf-workflow-images-to-pdf': ['transfer', 'IMG', 'PDF'],
    'pdf-pages': ['transfer', 'PDF', 'PNG'],
    'image-workflow-extract-images': ['transfer', 'PDF', 'IMG'],
    'design-svg-to-png': ['transfer', 'SVG', 'PNG'],
    'design-background': ['texture', 'background'],
    'design-mesh-gradient': ['texture', 'mesh'],
    'design-pattern': ['texture', 'pattern'],
    'design-noise-texture': ['texture', 'noise'],
    'design-css-pattern': ['texture', 'css'],
    'image-workflow-gif-frames': ['transfer', 'GIF', '▦'],
    'image-workflow-webcam': ['webcam'],
    'image-edit': ['photo', 'edit'],
} satisfies Record<ImageTask, Scene>;

const artworkByTask: Partial<Record<TaskId, Scene>> = artwork;
export const imageWorkflowArtwork = (task: TaskId) => artworkByTask[task];

const panel = 'rounded-md border border-current/15 bg-white shadow-sm dark:bg-zinc-900';
const checker =
    'bg-[conic-gradient(currentColor_25%,transparent_0_50%,currentColor_0_75%,transparent_0)] bg-[size:10px_10px]';

function Photo({ className }: { className?: string }) {
    return (
        <div className={cn('relative overflow-hidden bg-brand-50 dark:bg-brand-950', className)}>
            <span className="absolute top-[15%] left-[15%] aspect-square h-1/4 rounded-full bg-brand-300/80 dark:bg-brand-300/85" />
            <span className="absolute inset-x-0 bottom-0 h-[82%] bg-brand-200 [clip-path:polygon(0_82%,30%_32%,51%_66%,73%_8%,100%_54%,100%_100%,0_100%)] dark:bg-brand-400/45" />
            <span className="absolute inset-x-0 bottom-0 h-1/2 bg-brand-300 [clip-path:polygon(0_85%,35%_15%,63%_68%,82%_40%,100%_77%,100%_100%,0_100%)] dark:bg-brand-400/75" />
        </div>
    );
}

const filters: Record<string, string> = {
    grayscale: 'grayscale',
    sepia: 'sepia',
    invert: 'invert',
    duotone: 'grayscale contrast-150 sepia hue-rotate-[210deg] saturate-300',
    posterize: 'saturate-200 contrast-150',
    threshold: 'grayscale contrast-[8]',
    emboss: 'grayscale contrast-50 brightness-125',
    edges: 'invert grayscale contrast-[3]',
    sketch: 'grayscale contrast-200 brightness-150',
    colorize: 'sepia hue-rotate-[110deg] saturate-200',
    blur: 'blur-[3px] scale-110',
    sharp: 'saturate-150 contrast-125',
    gamma: 'brightness-150',
    hue: 'hue-rotate-[110deg]',
    solarize: 'invert-[.65] contrast-200 saturate-200',
    effects: 'hue-rotate-[275deg] saturate-200',
};

function PhotoPreview({ treatment }: { treatment: string }) {
    const overlayIcons: Record<string, IconSvgElement> = {
        edit: PencilEdit01Icon,
        viewer: Search01Icon,
        text: CursorTextIcon,
    };
    const overlayIcon = overlayIcons[treatment];
    return (
        <div
            className={cn(
                panel,
                'relative h-12 w-[74px] p-1',
                treatment === 'frame' && 'border-4 border-double',
                treatment === 'rounded' && 'rounded-2xl',
                treatment === 'circle' && 'size-14 rounded-full',
            )}
        >
            <div className="relative h-full overflow-hidden rounded-[inherit]">
                <Photo
                    className={cn(
                        'h-full',
                        filters[treatment],
                        treatment === 'flip' && '-scale-x-100',
                    )}
                />
                {treatment === 'redact' && (
                    <span className="absolute right-1 bottom-2 left-1 h-3 rounded-sm bg-slate-500 dark:bg-slate-300" />
                )}
                {(treatment === 'pixel-region' || treatment === 'pixelate') && (
                    <span
                        className={cn(
                            'absolute bg-brand-100/80 text-brand-500/40 dark:bg-brand-950/75 dark:text-brand-200/50',
                            checker,
                            treatment === 'pixelate' ? 'inset-0' : 'inset-x-4 top-1 bottom-1',
                        )}
                    />
                )}
                {treatment === 'halftone' && (
                    <span className="absolute inset-0 bg-[radial-gradient(currentColor_1.4px,transparent_1.5px)] bg-[size:5px_5px] opacity-40" />
                )}
                {treatment === 'grain' && (
                    <span className="absolute inset-0 bg-[radial-gradient(white_.7px,transparent_1px),radial-gradient(black_.8px,transparent_1px)] bg-[position:1px_0,0_2px] bg-[size:3px_5px,5px_4px] opacity-55" />
                )}
                {treatment === 'vignette' && (
                    <span className="absolute inset-0 shadow-[inset_0_0_12px_5px_#172033]" />
                )}
                {treatment === 'compare' && (
                    <span className="absolute inset-y-0 left-1/2 w-1/2 border-l-2 border-white backdrop-grayscale" />
                )}
                {['transparent', 'remove-white', 'green-screen'].includes(treatment) && (
                    <span
                        className={cn(
                            'absolute inset-y-0 right-0 w-1/2 border-l border-current/30',
                            treatment === 'transparent' && 'top-1/3 w-full border-t border-l-0',
                            treatment === 'green-screen'
                                ? 'bg-brand-200 text-brand-600/30 dark:bg-brand-700 dark:text-brand-200/35'
                                : 'bg-white text-slate-400/45',
                            checker,
                        )}
                    />
                )}
                {['watermark', 'meme', 'caption'].includes(treatment) && (
                    <span
                        className={cn(
                            'absolute inset-x-0 text-center font-mono text-[8px] font-bold text-slate-700 dark:text-slate-100',
                            treatment === 'watermark'
                                ? 'top-1/3 -rotate-12 bg-white/45 dark:bg-black/25'
                                : 'bottom-0 bg-slate-100/95 dark:bg-slate-800/90',
                        )}
                    >
                        {{ watermark: '©', meme: 'MEME', caption: 'Caption' }[treatment]}
                    </span>
                )}
                {treatment === 'placeholder' && (
                    <span className="absolute inset-0 grid place-items-center bg-slate-100 font-mono text-[9px] font-bold dark:bg-slate-800">
                        640×480
                    </span>
                )}
            </div>
            {overlayIcon && (
                <span
                    className={cn(
                        panel,
                        'absolute -right-3 -bottom-1 grid size-7 place-items-center',
                    )}
                >
                    <HugeiconsIcon icon={overlayIcon} size={19} />
                </span>
            )}
        </div>
    );
}

function FormatCard({ label, small }: { label: string; small?: boolean }) {
    return (
        <span
            className={cn(
                panel,
                'grid shrink-0 place-items-center font-mono text-[11px] font-bold',
                small ? 'h-7 min-w-8 px-1' : 'h-11 min-w-9 px-1',
            )}
        >
            {label}
        </span>
    );
}

export function Transfer({ from, to }: { from: string; to: string }) {
    const compress = from.endsWith(' MB') && to.endsWith('K');
    return (
        <div className="flex items-center gap-1">
            <FormatCard label={from} />
            <span className="text-base font-bold" aria-hidden="true">
                →
            </span>
            <FormatCard label={to} small={compress} />
        </div>
    );
}

function Editor() {
    return (
        <div className={cn(panel, 'flex h-12 w-24 items-center gap-1.5 p-1')}>
            <Photo className="h-full w-14 rounded-sm" />
            <div className="grid flex-1 gap-2">
                {['left-1', 'right-1', 'left-2'].map((position) => (
                    <span key={position} className="relative h-0.5 rounded-full bg-current/35">
                        <span
                            className={cn(
                                'absolute top-1/2 size-1.5 -translate-y-1/2 rounded-full bg-current/55',
                                position,
                            )}
                        />
                    </span>
                ))}
            </div>
        </div>
    );
}

function WindowPreview({ device }: { device: string }) {
    const phone = device === 'phone';
    return (
        <div
            className={cn(
                'relative border border-current/20 bg-current/15 p-1.5 shadow-sm dark:bg-current/20',
                phone ? 'h-14 w-8 rounded-lg' : 'h-12 w-[82px] rounded-lg',
                device === 'browser' && '-rotate-6',
            )}
        >
            <div className="flex h-full flex-col overflow-hidden rounded-sm bg-white text-slate-700 dark:bg-zinc-900 dark:text-slate-300">
                {!phone && (
                    <div
                        className={cn(
                            'flex h-2.5 shrink-0 items-center gap-0.5 bg-slate-100 px-1 text-[7px] dark:bg-slate-700',
                            device === 'windows' && 'justify-end',
                        )}
                    >
                        {device === 'windows' ? (
                            '− □ ×'
                        ) : (
                            <>
                                <span className="size-1 rounded-full bg-brand-200" />
                                <span className="size-1 rounded-full bg-brand-300" />
                                {device === 'mac' && (
                                    <span className="size-1 rounded-full bg-brand-400" />
                                )}
                                {device === 'address' && (
                                    <span className="ml-1 h-1 flex-1 rounded-full bg-white dark:bg-zinc-800" />
                                )}
                            </>
                        )}
                    </div>
                )}
                <div className="grid gap-[3px] p-1.5">
                    <span className="h-2 w-3/4 rounded-sm bg-brand-200 dark:bg-brand-400/45" />
                    <span className="h-0.5 rounded-full bg-current/40" />
                    <span className="h-0.5 w-2/3 rounded-full bg-current/35" />
                </div>
            </div>
            {device === 'laptop' && (
                <span className="absolute -inset-x-2 bottom-0 h-1.5 rounded-b-lg bg-slate-300 dark:bg-slate-600" />
            )}
        </div>
    );
}

function Transform({ kind, label }: { kind: 'crop' | 'resize' | 'rotate'; label?: string }) {
    const icons = { crop: CropIcon, resize: ArrowExpand01Icon, rotate: Rotate01Icon };
    return (
        <div className="relative grid h-14 w-24 place-items-center">
            {kind === 'resize' && (
                <span className="absolute inset-y-1 right-1 left-2 rounded-md border border-dashed border-current/70" />
            )}
            <div
                className={cn(
                    panel,
                    'absolute top-2 left-2 p-1',
                    kind === 'rotate' && '-rotate-20',
                )}
            >
                <Photo className="h-8 w-12 rounded-sm" />
            </div>
            {kind === 'crop' && (
                <span className="absolute top-3 left-7 size-7 border-2 border-white shadow-[0_0_0_1px_currentColor]" />
            )}
            <span
                className={cn(
                    panel,
                    'absolute right-1 bottom-1 grid size-8 place-items-center font-mono text-xs font-bold',
                )}
            >
                {label || <HugeiconsIcon icon={icons[kind]} size={23} />}
            </span>
        </div>
    );
}

function Tiles({ layout }: { layout: string }) {
    const strips = ['join', 'horizontal', 'vertical'].includes(layout);
    return (
        <div
            className={cn(
                panel,
                'grid h-12 w-[74px] grid-cols-2 gap-0.5 p-1',
                layout === 'vertical' && 'w-9 grid-cols-1',
                layout === 'horizontal' && 'h-8 w-24',
                layout === 'contact' && 'grid-cols-3 gap-x-1 gap-y-2',
                layout === 'sprites' && 'grid-cols-3 gap-1',
                layout === 'split' && 'gap-1.5 border-dashed',
            )}
        >
            {Array.from({ length: strips ? 2 : layout === 'split' ? 4 : 6 }, (_, index) =>
                layout === 'sprites' ? (
                    <span
                        key={index}
                        className="grid place-items-center rounded-sm bg-current/15 text-[10px] leading-none"
                    >
                        {['★', '◆', '●', '✦', '▲', '■'][index]}
                    </span>
                ) : (
                    <Photo key={index} className="rounded-sm" />
                ),
            )}
        </div>
    );
}

function Palette({ mode }: { mode: string }) {
    return (
        <div className="relative flex h-14 w-24 items-start justify-center">
            <Photo
                className={cn(
                    'h-9 w-16 rounded-md border border-current/25 shadow-sm',
                    mode === 'vision' && 'hue-rotate-[290deg]',
                )}
            />
            <div className={cn(panel, 'absolute inset-x-1 bottom-0 grid grid-cols-4 gap-1 p-1')}>
                {['bg-brand-100', 'bg-brand-200', 'bg-brand-300', 'bg-brand-400'].map(
                    (color, index) => (
                        <span
                            key={color}
                            className={cn(
                                'h-3 rounded-sm',
                                color,
                                mode === 'filters' && (index % 2 ? 'sepia' : 'grayscale'),
                                mode === 'vision' && 'saturate-50',
                            )}
                        />
                    ),
                )}
            </div>
        </div>
    );
}

const textures: Record<string, string> = {
    background:
        'bg-[linear-gradient(135deg,var(--color-brand-100)_35%,var(--color-brand-200)_35%_70%,var(--color-brand-50)_70%)] dark:bg-[linear-gradient(135deg,var(--color-brand-900)_35%,var(--color-brand-800)_35%_70%,var(--color-brand-950)_70%)]',
    mesh: 'bg-[radial-gradient(at_10%_20%,var(--color-brand-100),transparent_70%),radial-gradient(at_95%_0%,var(--color-brand-50),transparent_75%),radial-gradient(at_60%_95%,var(--color-brand-300),transparent_70%)] dark:bg-[radial-gradient(at_10%_20%,var(--color-brand-900),transparent_70%),radial-gradient(at_95%_0%,var(--color-brand-950),transparent_75%),radial-gradient(at_60%_95%,var(--color-brand-700),transparent_70%)]',
    pattern: 'bg-[radial-gradient(currentColor_2px,transparent_2.5px)] bg-[size:11px_11px]',
    noise: 'bg-[radial-gradient(currentColor_.8px,transparent_1px),radial-gradient(currentColor_.6px,transparent_1px)] bg-[position:2px_1px,0_2px] bg-[size:4px_5px,5px_3px]',
    css: 'bg-[repeating-linear-gradient(135deg,transparent_0_7px,currentColor_7px_9px)]',
};

const scenes = {
    editor: () => <Editor />,
    window: (detail: string) => <WindowPreview device={detail} />,
    transfer: (detail: string, output: string) => <Transfer from={detail} to={output} />,
    resize: (detail: string) => <Transform kind="resize" label={detail} />,
    crop: () => <Transform kind="crop" />,
    rotate: () => <Transform kind="rotate" />,
    photo: (detail: string) => <PhotoPreview treatment={detail} />,
    tiles: (detail: string) => <Tiles layout={detail} />,
    palette: (detail: string) => <Palette mode={detail} />,
    texture: (detail: string) => (
        <div className={cn(panel, 'h-12 w-20 text-current/40', textures[detail])} />
    ),
    document: (detail: string) => (
        <div
            className={cn(
                panel,
                'grid h-14 w-14 content-center gap-1 p-2 font-mono text-[11px] font-bold',
            )}
        >
            <span>{detail}</span>
            <span className="h-0.5 rounded-full bg-current/50" />
            <span className="h-0.5 w-2/3 rounded-full bg-current/35" />
        </div>
    ),
    batch: (detail: string) => (
        <div className="relative h-14 w-24">
            <div className={cn(panel, 'absolute top-1 left-2 h-9 w-12 -rotate-18')} />
            <div className={cn(panel, 'absolute top-2 left-4 h-9 w-12 -rotate-8')} />
            <div className={cn(panel, 'absolute bottom-1 left-5 p-1')}>
                <Photo className="h-7 w-11 rounded-sm" />
            </div>
            <span
                className={cn(
                    panel,
                    'absolute right-0 bottom-0 px-1.5 py-1 font-mono text-[10px] font-bold',
                )}
            >
                {detail}
            </span>
        </div>
    ),
    icons: (detail: string) => (
        <div className="flex items-end gap-1">
            {['size-11 text-lg', 'size-8 text-sm', 'size-5 text-xs'].map((size) => (
                <span
                    key={size}
                    className={cn(panel, 'grid place-items-center bg-current/10 font-bold', size)}
                >
                    {detail}
                </span>
            ))}
        </div>
    ),
    webcam: () => (
        <div className={cn(panel, 'relative grid h-11 w-16 place-items-center')}>
            <HugeiconsIcon icon={Camera01Icon} size={30} />
            <span className="absolute top-1 right-1 size-1.5 rounded-full bg-brand-300 dark:bg-brand-400/75" />
        </div>
    ),
};

export function ImageWorkflowPreview({
    scene: [kind, detail = '', output = ''],
}: {
    scene: Scene;
}) {
    return (
        <div className="grid h-16 w-28 place-items-center" data-image-workflow-art={kind}>
            {scenes[kind](detail, output)}
        </div>
    );
}

import { ConfirmButton } from '@/components/ui/confirm-button';
import {
    Delete02Icon,
    Download04Icon,
    PauseIcon,
    PlayIcon,
    Tick02Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { cva, type VariantProps } from 'class-variance-authority';
import {
    useCallback,
    useEffect,
    useId,
    useRef,
    useState,
    type PointerEvent,
    type ReactNode,
} from 'react';
import { useToolValues } from '@/hooks/use-tool-values';
import { useZoomScale } from '@/hooks/use-zoom';
import { scene, type PhotoSvg, type SceneBlock } from '@/lib/photo-effects';
import { photoLook, type PhotoLook, type PhotoText } from '@/lib/photo-look';
import type { VideoLook } from '@/lib/media-edit';

import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { cn } from '@/lib/utils';

type Children = { children: ReactNode };

function MediaStack({ children, onSpace }: Children & { onSpace?: () => void }) {
    return (
        <div
            data-slot="media-stack"
            tabIndex={onSpace ? -1 : undefined}
            onKeyDown={(event) => {
                if (!onSpace || event.key !== ' ') return;
                if ((event.target as HTMLElement).closest('button, input, textarea, select, a'))
                    return;
                event.preventDefault();
                onSpace();
            }}
            className="flex min-h-0 flex-1 flex-col outline-none"
        >
            {children}
        </div>
    );
}

function FileMedia({
    file,
    video,
    onElement,
}: {
    file: File;
    video?: boolean;
    onElement: (node: HTMLMediaElement | null) => void;
}) {
    const attach = useCallback(
        (node: HTMLMediaElement | null) => {
            if (!node) return;
            const url = URL.createObjectURL(file);
            node.src = url;
            onElement(node);
            return () => {
                node.pause();
                onElement(null);
                URL.revokeObjectURL(url);
            };
        },
        [file, onElement],
    );
    if (video)
        return (
            <video
                ref={attach}
                playsInline
                preload="metadata"
                aria-label={file.name}
                className="size-full bg-black object-contain"
            />
        );
    return <audio ref={attach} preload="metadata" aria-label={file.name} className="hidden" />;
}

function Scrubber({
    value,
    label,
    valueText,
    onSeek,
}: {
    value: number;
    label: string;
    valueText: string;
    onSeek: (fraction: number) => void;
}) {
    const [dragging, setDragging] = useState(false);
    const seekAt = (event: PointerEvent<HTMLDivElement>) => {
        const box = event.currentTarget.getBoundingClientRect();
        onSeek(Math.min(1, Math.max(0, (event.clientX - box.left) / box.width)));
    };
    const keys: Record<string, number> = {
        ArrowLeft: value - 0.05,
        ArrowRight: value + 0.05,
        PageDown: value - 0.2,
        PageUp: value + 0.2,
        Home: 0,
        End: 1,
    };
    return (
        <div
            role="slider"
            tabIndex={0}
            aria-label={label}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(value * 100)}
            aria-valuetext={valueText}
            onPointerDown={(event) => {
                event.currentTarget.setPointerCapture(event.pointerId);
                setDragging(true);
                seekAt(event);
            }}
            onPointerMove={(event) => {
                if (dragging) seekAt(event);
            }}
            onPointerUp={() => setDragging(false)}
            onPointerCancel={() => setDragging(false)}
            onKeyDown={(event) => {
                const next = keys[event.key];
                if (next === undefined) return;
                event.preventDefault();
                onSeek(Math.min(1, Math.max(0, next)));
            }}
            className="absolute inset-0 cursor-pointer touch-none rounded-md focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
        />
    );
}

function WaveSkeleton() {
    return (
        <span
            aria-label="Reading the sound"
            role="img"
            className="block h-full w-full bg-secondary motion-safe:animate-pulse"
        />
    );
}

const videoFrameVariants = cva(
    'relative flex aspect-video max-w-full items-center justify-center overflow-hidden rounded-md bg-[#2c2c2a] text-white',
    {
        variants: {
            size: { phone: 'w-[330px] max-w-full', tablet: 'w-[520px]', desktop: 'w-[640px]' },
        },
        defaultVariants: { size: 'desktop' },
    },
);

const PORTRAIT_HEIGHT = { phone: 186, tablet: 293, desktop: 360 };

function VideoFrame({
    size,
    time,
    look,
    children,
}: VariantProps<typeof videoFrameVariants> & {
    time: string;
    look?: VideoLook;
    children?: ReactNode;
}) {
    const aspect = look?.aspect ?? 16 / 9;
    const tall = aspect < 16 / 9 - 0.01;
    const sheet = look?.sheet;
    const crop = look?.crop;
    return (
        <div
            className={videoFrameVariants({ size })}
            style={{
                aspectRatio: aspect,
                ...(tall ? { width: 'auto', height: PORTRAIT_HEIGHT[size ?? 'desktop'] } : {}),
            }}
        >
            {sheet ? (
                <div
                    className="grid size-full gap-0.5 p-1"
                    style={{ gridTemplateColumns: `repeat(${sheet.columns}, minmax(0, 1fr))` }}
                >
                    {Array.from({ length: Math.max(sheet.count, 1) }, (_, index) => (
                        <span
                            key={index}
                            className="flex min-h-0 items-end overflow-hidden rounded-sm bg-white/15 px-1 text-2xs opacity-90"
                        >
                            {sheet.stamps[index] ?? ''}
                        </span>
                    ))}
                    {children ? <span className="hidden">{children}</span> : null}
                </div>
            ) : (
                <span
                    className="relative flex size-full items-center justify-center transition-[transform,filter] duration-200"
                    style={{
                        transform: `rotate(${look?.rotate ?? 0}deg) scale(${look?.flipX ? -1 : 1}, ${look?.flipY ? -1 : 1})`,
                        filter: look?.soft ? `blur(${look.soft}px)` : undefined,
                    }}
                >
                    {children ?? <HugeiconsIcon icon={PlayIcon} className="size-[17px]" />}
                    {look?.rotate || look?.flipX || look?.flipY ? (
                        <span className="absolute top-2 left-2.5 size-2 rounded-full bg-[#f59e0b]" />
                    ) : null}
                </span>
            )}
            {crop ? (
                <span
                    className="absolute border-2 border-[#f59e0b] shadow-[0_0_0_999px_rgb(0_0_0/0.5)] transition-all duration-200"
                    style={{
                        left: `${crop.left}%`,
                        top: `${crop.top}%`,
                        width: `${crop.width}%`,
                        height: `${crop.height}%`,
                    }}
                />
            ) : null}
            {crop ? (
                <span
                    className="absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white"
                    style={{ left: `${crop.x}%`, top: `${crop.y}%` }}
                />
            ) : null}
            <span className="absolute bottom-2 left-2.5 text-2xs opacity-80">{time}</span>
            {look?.label ? (
                <span className="absolute right-2.5 bottom-2 text-2xs opacity-80">
                    {look.label}
                </span>
            ) : null}
        </div>
    );
}

const photoPreviewVariants = cva(
    'relative shrink-0 transition-[padding,background-color,scale] duration-200',
    {
        variants: {
            size: {
                phone: 'h-[300px] w-[190px]',
                tablet: 'h-[400px] w-[250px]',
                desktop: 'h-[460px] w-[290px]',
            },
        },
        defaultVariants: { size: 'desktop' },
    },
);

const MARK_SPOTS = [
    'top-[8%] left-[6%]',
    'top-[82%] left-[60%]',
    'top-[8%] left-[62%]',
    'top-[82%] left-[6%]',
    'top-[20%] left-[34%]',
    'top-[70%] left-[34%]',
];

const CROP_INSETS: Record<string, string> = {
    '1:1': 'inset-x-[3%] inset-y-[23%]',
    '4:5': 'inset-x-[3%] inset-y-[18%]',
    '16:9': 'inset-x-[3%] inset-y-[37%]',
    '9:16': 'inset-x-[14%] inset-y-[6%]',
    '3:2': 'inset-x-[3%] inset-y-[31%]',
    '4:3': 'inset-x-[3%] inset-y-[28%]',
};

function PhotoFilter({ id, svg }: { id: string; svg: PhotoSvg }) {
    const funcs = svg.table
        ? (['R', 'G', 'B'] as const).map((channel) => {
              const props = {
                  type: svg.table?.type,
                  tableValues: svg.table?.values?.join(' '),
                  exponent: svg.table?.exponent,
                  amplitude: svg.table?.type === 'gamma' ? 1 : undefined,
                  offset: svg.table?.type === 'gamma' ? 0 : undefined,
              };
              if (channel === 'R') return <feFuncR key={channel} {...props} />;
              if (channel === 'G') return <feFuncG key={channel} {...props} />;
              return <feFuncB key={channel} {...props} />;
          })
        : null;
    const block = svg.mosaic ?? 0;
    return (
        <svg aria-hidden className="absolute size-0">
            <filter id={id} colorInterpolationFilters="sRGB" x="0" y="0" width="100%" height="100%">
                {svg.matrix ? <feColorMatrix type="matrix" values={svg.matrix.join(' ')} /> : null}
                {svg.kernel ? (
                    <feConvolveMatrix
                        order="3"
                        kernelMatrix={svg.kernel.map((value) => value.toFixed(3)).join(' ')}
                        bias={svg.bias ?? 0}
                        divisor="1"
                        preserveAlpha="true"
                    />
                ) : null}
                {funcs ? <feComponentTransfer>{funcs}</feComponentTransfer> : null}
                {block ? (
                    <>
                        <feFlood x={block / 2} y={block / 2} width="1" height="1" result="dot" />
                        <feComposite in="dot" width={block} height={block} result="cell" />
                        <feTile in="cell" result="grid" />
                        <feComposite in="SourceGraphic" in2="grid" operator="in" />
                        <feMorphology operator="dilate" radius={block / 2} />
                    </>
                ) : null}
                {svg.noise ? (
                    <>
                        <feTurbulence
                            type="fractalNoise"
                            baseFrequency="0.85"
                            numOctaves="2"
                            seed={svg.noise.seed}
                            result="noise"
                        />
                        <feColorMatrix
                            in="noise"
                            type="matrix"
                            values="0.33 0.33 0.33 0 0 0.33 0.33 0.33 0 0 0.33 0.33 0.33 0 0 0 0 0 0 1"
                            result="grey"
                        />
                        <feComposite
                            in="SourceGraphic"
                            in2="grey"
                            operator="arithmetic"
                            k1="0"
                            k2="1"
                            k3={svg.noise.amount}
                            k4={-svg.noise.amount / 2}
                            result="grain"
                        />
                        <feComposite in="grain" in2="SourceGraphic" operator="in" />
                    </>
                ) : null}
            </filter>
        </svg>
    );
}

const SCENE_SPOTS: Record<SceneBlock, string> = {
    backdrop: 'inset-0',
    left: 'inset-y-0 left-0 w-[22%]',
    right: 'inset-y-0 right-0 w-[40%]',
    body: 'top-[47%] left-[41%] h-[30%] w-[22%] rounded-t-full',
    face: 'top-[36%] left-[44%] h-[13%] w-[16%] rounded-full',
    laptop: 'top-[43%] left-[41%] h-[16%] w-[24%] rounded-[4px]',
};

const FONTS: Record<string, string> = {
    serif: 'Georgia, serif',
    monospace: 'ui-monospace, monospace',
};

function PhotoWords({ text }: { text: PhotoText }) {
    const style = {
        fontFamily: FONTS[text.font] ?? 'system-ui, sans-serif',
        fontSize: Math.min(Math.max(text.size / 2, 6), 96),
        color: text.color,
        opacity: text.placeholder ? text.opacity * 0.6 : text.opacity,
        WebkitTextStroke: text.outlineWidth
            ? `${Math.min(text.outlineWidth / 2, 6)}px ${text.outline}`
            : undefined,
    };
    if (text.repeat)
        return (
            <div className="absolute inset-[-20%] flex -rotate-[24deg] flex-wrap content-around justify-around gap-6 overflow-hidden">
                {Array.from({ length: 12 }, (_, index) => (
                    <span key={index} className="font-bold whitespace-nowrap" style={style}>
                        {text.text}
                    </span>
                ))}
            </div>
        );
    return (
        <span
            className={cn(
                'absolute max-w-[90%] -translate-x-1/2 -translate-y-1/2 truncate font-bold whitespace-nowrap',
                text.placeholder && 'rounded-sm border border-dashed border-white/70 px-1',
            )}
            style={{ ...style, left: `${text.x}%`, top: `${text.y}%` }}
        >
            {text.text}
        </span>
    );
}

function PhotoChrome({ chrome }: { chrome: NonNullable<PhotoLook['chrome']> }) {
    return (
        <div
            className={cn(
                'flex h-7 flex-none items-center gap-1.5 px-2 text-[10px]',
                chrome.style === 'Windows'
                    ? 'bg-[#f3f3f3] text-[#1b1b1b]'
                    : 'bg-[#e8e8ec] text-[#3c3c43]',
            )}
        >
            {chrome.style === 'Windows' ? null : (
                <span className="flex gap-1">
                    <i className="size-2 rounded-full bg-[#ff5f57]" />
                    <i className="size-2 rounded-full bg-[#febc2e]" />
                    <i className="size-2 rounded-full bg-[#28c840]" />
                </span>
            )}
            {chrome.address !== undefined ? (
                <>
                    <span className="max-w-[30%] truncate rounded-t bg-white px-1.5 py-0.5">
                        {chrome.title}
                    </span>
                    <span className="min-w-0 flex-1 truncate rounded bg-white px-1.5 py-0.5 text-[#6e6e73]">
                        {chrome.address}
                    </span>
                </>
            ) : (
                <span
                    className={cn(
                        'min-w-0 flex-1 truncate',
                        chrome.style === 'macOS' && 'text-center',
                    )}
                >
                    {chrome.title}
                </span>
            )}
            {chrome.style === 'Windows' ? <span className="tracking-[6px]">–□×</span> : null}
        </div>
    );
}

function FileImage({ file, size }: VariantProps<typeof photoPreviewVariants> & { file: File }) {
    const attach = useCallback(
        (node: HTMLImageElement | null) => {
            if (!node) return;
            const url = URL.createObjectURL(file);
            node.src = url;
            return () => URL.revokeObjectURL(url);
        },
        [file],
    );
    return (
        <div className={photoPreviewVariants({ size })}>
            <img ref={attach} alt={file.name} className="h-full w-full object-contain" />
        </div>
    );
}

function PhotoPreview({
    size,
    look: given,
    kind,
}: VariantProps<typeof photoPreviewVariants> & { look?: PhotoLook; kind?: string }) {
    const ctx = useToolValues();
    const zoom = useZoomScale();
    const filterId = `photo-filter-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
    const look = given ?? (ctx ? photoLook(ctx.fields, ctx.values, kind) : {});
    const scale = look.scale ?? zoom;
    const crop = look.cropBox
        ? undefined
        : look.crop
          ? (CROP_INSETS[look.crop] ?? 'inset-[3%]')
          : undefined;
    const parts = look.scene ?? scene();
    const device = look.device;
    const edge = device
        ? { width: device.kind === 'phone' ? 9 : 7, color: device.color }
        : look.frame
          ? { width: look.frame, color: look.frameColor }
          : undefined;
    return (
        <div
            role="img"
            aria-label={crop || look.cropBox ? 'Photo with a crop frame' : 'Photo preview'}
            className={photoPreviewVariants({ size })}
            style={{
                padding: look.pad,
                backgroundColor: look.pad ? look.padColor : undefined,
                scale: scale === 1 ? undefined : String(scale),
            }}
        >
            {look.svg ? <PhotoFilter id={filterId} svg={look.svg} /> : null}
            <div
                className={cn(
                    'relative flex h-full w-full flex-col overflow-hidden shadow-[0_2px_12px_rgb(0_0_0/0.2)] transition-[transform,filter,opacity,border-radius] duration-200',
                    device?.kind === 'laptop' && 'h-[62%]',
                )}
                style={{
                    transform: look.transform,
                    opacity: look.opacity,
                    borderRadius: device?.kind === 'phone' ? 28 : look.radius,
                    boxShadow: look.shadow
                        ? `0 ${look.shadow / 3}px ${look.shadow}px rgb(0 0 0 / 0.35)`
                        : undefined,
                }}
            >
                {look.chrome ? <PhotoChrome chrome={look.chrome} /> : null}
                <div className="relative min-h-0 flex-1 overflow-hidden bg-[repeating-conic-gradient(#e2e8f0_0_25%,#fff_0_50%)] bg-size-[16px_16px]">
                    <div
                        className="absolute inset-0"
                        style={{
                            filter:
                                [look.filter, look.svg ? `url(#${filterId})` : '']
                                    .filter(Boolean)
                                    .join(' ') || undefined,
                        }}
                    >
                        {(Object.keys(SCENE_SPOTS) as SceneBlock[]).map((block) =>
                            block === 'laptop' ? (
                                <div
                                    key={block}
                                    className={cn(
                                        'absolute',
                                        SCENE_SPOTS[block],
                                        !look.scene &&
                                            'bg-[repeating-linear-gradient(45deg,#b4b2a9_0_4px,#d3d1c7_4px_8px)]',
                                    )}
                                    style={{
                                        backgroundColor: look.scene
                                            ? parts[block].color
                                            : undefined,
                                        opacity: parts[block].alpha,
                                    }}
                                />
                            ) : look.ai === 'Remove background' &&
                              ['backdrop', 'left', 'right'].includes(block) ? null : (
                                <div
                                    key={block}
                                    className={cn('absolute', SCENE_SPOTS[block])}
                                    style={{
                                        backgroundColor: parts[block].color,
                                        opacity: parts[block].alpha,
                                    }}
                                />
                            ),
                        )}
                    </div>
                    {look.tints?.map((tint) => (
                        <div
                            key={tint.blend}
                            className="absolute inset-0"
                            style={{
                                backgroundColor: tint.color,
                                mixBlendMode: tint.blend,
                                opacity: tint.alpha,
                            }}
                        />
                    ))}
                    {look.dots ? (
                        <div
                            className="absolute inset-0 mix-blend-multiply"
                            style={{
                                backgroundImage: `radial-gradient(circle, ${look.dots.ink} 0 35%, transparent 38%)`,
                                backgroundSize: `${look.dots.size}px ${look.dots.size}px`,
                            }}
                        />
                    ) : null}
                    {look.vignette ? (
                        <div
                            className="absolute inset-0"
                            style={{
                                background: `radial-gradient(ellipse at center, transparent 45%, rgb(0 0 0 / ${look.vignette}) 100%)`,
                            }}
                        />
                    ) : null}
                    {look.compare ? (
                        look.compare.mode === 'Difference' ? (
                            <div className="absolute inset-0 bg-black/85">
                                <div className="absolute top-[36%] left-[44%] h-[13%] w-[16%] rounded-full bg-[#f0f]/70" />
                            </div>
                        ) : (
                            <>
                                <div
                                    className="absolute inset-y-0 right-0 backdrop-hue-rotate-60 backdrop-saturate-150"
                                    style={{ left: `${look.compare.at}%` }}
                                />
                                <div
                                    className="absolute inset-y-0 w-0.5 bg-white shadow-[0_0_4px_rgb(0_0_0/0.5)]"
                                    style={{ left: `${look.compare.at}%` }}
                                />
                            </>
                        )
                    ) : null}
                    {look.depth ? (
                        <div
                            className="absolute inset-0 transition-[backdrop-filter,mask-image] duration-200"
                            style={{
                                backdropFilter: `blur(${look.depth.blur}px)`,
                                maskImage: `radial-gradient(ellipse 60% 45% at 52% 56%, transparent ${look.depth.focus * 0.9}%, black ${look.depth.focus * 0.9 + 15}%)`,
                            }}
                        />
                    ) : null}
                    {look.redact ? (
                        <div
                            className={
                                look.redact === 'Pixelate faces'
                                    ? 'absolute top-[35%] left-[43%] h-[15%] w-[18%] rounded-sm bg-[repeating-conic-gradient(#c08a64_0_25%,#e0b28e_0_50%)] bg-size-[10px_10px]'
                                    : look.redact === 'Solid black'
                                      ? 'absolute top-[35%] left-[43%] h-[15%] w-[18%] bg-black'
                                      : 'absolute top-[34%] left-[42%] h-[17%] w-[20%] rounded-full backdrop-blur-md'
                            }
                            style={
                                look.block
                                    ? { backgroundSize: `${look.block / 2}px ${look.block / 2}px` }
                                    : undefined
                            }
                        />
                    ) : null}
                    {MARK_SPOTS.slice(0, look.marks ?? 0).map((spot) => (
                        <div
                            key={spot}
                            className={cn(
                                'absolute h-[8%] w-[30%]',
                                spot,
                                look.redact === 'Solid black'
                                    ? 'bg-black'
                                    : 'bg-white/10 backdrop-blur-md',
                            )}
                        />
                    ))}
                    {look.marker ? (
                        <div
                            className="absolute top-[33%] left-[38%] h-[20%] w-[30%] rounded-full border-solid"
                            style={{
                                borderWidth: Math.min(Math.max(look.marker.size, 1), 16),
                                borderColor: look.marker.color,
                            }}
                        />
                    ) : null}
                    {look.caption ? (
                        <span className="absolute inset-x-3 bottom-4 truncate text-center text-[18px] font-bold text-white [text-shadow:0_1px_4px_rgb(0_0_0/0.6)]">
                            {look.caption}
                        </span>
                    ) : null}
                </div>
                {look.text ? <PhotoWords text={look.text} /> : null}
                {edge ? (
                    <div
                        className="pointer-events-none absolute inset-0 rounded-[inherit] border-solid"
                        style={{ borderWidth: edge.width, borderColor: edge.color }}
                    />
                ) : null}
            </div>
            {device?.kind === 'laptop' ? (
                <div
                    className="mx-[-8%] h-3 rounded-b-lg"
                    style={{ backgroundColor: device.color }}
                />
            ) : null}
            {crop ? (
                <div className="pointer-events-none absolute inset-0 overflow-hidden">
                    <div
                        className={`absolute ${crop} border-2 border-white outline-[999px] outline-black/45 transition-all duration-200 outline-solid`}
                    />
                </div>
            ) : null}
            {look.cropBox ? (
                <div className="pointer-events-none absolute inset-0 overflow-hidden">
                    <div
                        className={cn(
                            'absolute border-2 border-white outline-[999px] outline-black/45 transition-all duration-200 outline-solid',
                            look.round && 'rounded-full',
                        )}
                        style={{
                            left: `${look.cropBox.left}%`,
                            top: `${look.cropBox.top}%`,
                            width: `${look.cropBox.width}%`,
                            height: `${look.cropBox.height}%`,
                        }}
                    />
                </div>
            ) : null}
        </div>
    );
}

function PlayerBar({ children }: Children) {
    return (
        <div className="flex flex-none items-center gap-2.5 border-t border-border bg-card px-3 py-2">
            {children}
        </div>
    );
}

const timecodeVariants = cva('font-mono whitespace-pre text-foreground', {
    variants: { size: { sm: 'text-xs', lg: 'text-[20px]' } },
    defaultVariants: { size: 'sm' },
});

function Timecode({ size, children }: VariantProps<typeof timecodeVariants> & Children) {
    return <span className={timecodeVariants({ size })}>{children}</span>;
}

function Timeline({ children }: Children) {
    return (
        <div className="grid flex-none gap-1.5 border-t border-border bg-card px-3 py-2.5">
            {children}
        </div>
    );
}

const trackVariants = cva('relative overflow-hidden rounded-md', {
    variants: {
        kind: {
            clips: 'h-11 bg-[repeating-linear-gradient(90deg,#b5d4f4_0_46px,#85b7eb_46px_48px)]',
            wave: 'h-8 bg-secondary',
            audio: 'h-[220px] border border-border bg-card',
            'audio-phone': 'h-[140px] border border-border bg-card',
            level: 'h-[160px] w-full max-w-[600px] border border-border bg-card',
        },
    },
    defaultVariants: { kind: 'wave' },
});

function Track({ kind, children }: VariantProps<typeof trackVariants> & { children?: ReactNode }) {
    return <div className={trackVariants({ kind })}>{children}</div>;
}

function Waveform({
    bars,
    seed,
    levels,
    density = 1,
    tint,
    ground,
    peaks,
    played,
}: {
    bars: number;
    seed: number;
    levels?: number[];
    density?: number;
    tint?: string;
    ground?: string;
    peaks?: number[];
    played?: number;
}) {
    const shape = (index: number) =>
        peaks
            ? 100 * (peaks[index] ?? 0)
            : 18 +
              70 *
                  Math.abs(
                      Math.sin(index * 0.37 * density + seed) * Math.cos(index * 0.11 * density),
                  );
    return (
        <div
            data-slot="waveform"
            className="flex h-full items-center gap-0.5"
            style={{ background: ground }}
        >
            {Array.from({ length: bars }, (_, index) => (
                <i
                    key={index}
                    className={cn(
                        'flex-1 rounded-[1px] bg-primary transition-[height,opacity] duration-200',
                        played === undefined || (index + 0.5) / bars <= played
                            ? 'opacity-75'
                            : 'opacity-30',
                    )}
                    style={{
                        background: tint,
                        height: `${Math.min(100, Math.max(2, Math.round(shape(index) * (levels?.[index] ?? 1))))}%`,
                    }}
                />
            ))}
        </div>
    );
}

function Spectrogram({ cells }: { cells: number[][] }) {
    return (
        <div className="flex h-full flex-col bg-[#0b1020] p-1" role="img" aria-label="Spectrogram">
            {cells.map((row, r) => (
                <div key={r} className="flex min-h-0 flex-1">
                    {row.map((value, c) => (
                        <i key={c} className="flex-1 bg-[#f59e0b]" style={{ opacity: value }} />
                    ))}
                </div>
            ))}
        </div>
    );
}

function SelectionRange({ start, end }: { start: number; end: number }) {
    return (
        <div
            className="absolute inset-y-0 rounded-md border-2 border-[#f59e0b] bg-[rgb(245_158_11/0.12)]"
            style={{ left: `${start}%`, right: `${100 - end}%` }}
        />
    );
}

function Playhead({ at }: { at: number }) {
    return <div className="absolute -inset-y-1 w-0.5 bg-[#ef4444]" style={{ left: `${at}%` }} />;
}

function TimeScale({ labels }: { labels: string[] }) {
    return (
        <div className="flex justify-between text-2xs text-muted-foreground">
            {labels.map((label, index) => (
                <span key={index}>{label}</span>
            ))}
        </div>
    );
}

const screenPreviewVariants = cva(
    'flex aspect-[16/10] items-center justify-center rounded-lg border border-border-strong bg-card text-muted-foreground',
    {
        variants: {
            size: { phone: 'w-[300px] max-w-full', tablet: 'w-[460px]', desktop: 'w-[600px]' },
        },
        defaultVariants: { size: 'desktop' },
    },
);

function ScreenPreview({ size, children }: VariantProps<typeof screenPreviewVariants> & Children) {
    return <div className={screenPreviewVariants({ size })}>{children}</div>;
}

function RecorderControls({ children }: Children) {
    return <div className="flex items-center gap-3.5">{children}</div>;
}

function RecordButton({
    label,
    onClick,
    recording: shown,
    busy,
}: {
    label: string;
    onClick?: () => void;
    recording?: boolean;
    busy?: boolean;
}) {
    const [pressed, setPressed] = useState(false);
    const recording = shown ?? pressed;
    return (
        <button
            type="button"
            aria-label={recording ? 'Stop recording' : label}
            aria-pressed={recording}
            disabled={busy}
            onClick={() => {
                if (shown === undefined) setPressed(!pressed);
                onClick?.();
            }}
            className="grid size-[58px] cursor-pointer place-items-center rounded-full border-4 border-card bg-[#e5484d] shadow-[0_0_0_2px_#e5484d] transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary aria-pressed:bg-card"
        >
            {recording ? <span className="size-5 rounded-sm bg-[#e5484d]" /> : null}
        </button>
    );
}

function LevelMeter({ levels }: { levels: number[] }) {
    return (
        <span className="flex h-6 items-end gap-0.5" aria-hidden>
            {levels.map((level, index) => (
                <i key={index} className="w-1 rounded-[1px] bg-primary" style={{ height: level }} />
            ))}
        </span>
    );
}

function IconSlider({
    label,
    value,
    startIcon,
    endIcon,
    onChange,
}: {
    label: string;
    value: number;
    startIcon: IconSvgElement;
    endIcon?: IconSvgElement;
    onChange?: (value: number) => void;
}) {
    return (
        <span className="flex items-center gap-1.5 text-muted-foreground">
            <HugeiconsIcon icon={startIcon} className="size-[17px]" />
            {onChange ? (
                <Slider
                    value={[value]}
                    max={100}
                    aria-label={label}
                    onValueChange={([next]) => onChange(next ?? 0)}
                />
            ) : (
                <Slider defaultValue={[value]} max={100} aria-label={label} />
            )}
            {endIcon ? <HugeiconsIcon icon={endIcon} className="size-[17px]" /> : null}
        </span>
    );
}

function TakeList({ children }: Children) {
    return <div className="grid gap-1.5">{children}</div>;
}

function TakeItem({
    label,
    url,
    audio,
    onDownload,
    onDelete,
}: {
    label: string;
    url?: string;
    audio?: boolean;
    onDownload?: () => void;
    onDelete?: () => void;
}) {
    const [playing, setPlaying] = useState(false);
    const [saved, setSaved] = useState(false);
    const player = useRef<HTMLAudioElement | null>(null);
    useEffect(() => () => player.current?.pause(), []);
    const play = () => {
        if (url && !audio) {
            window.open(url, '_blank', 'noopener');
            return;
        }
        if (url && !player.current) {
            player.current = new Audio(url);
            player.current.addEventListener('ended', () => setPlaying(false));
        }
        if (player.current) {
            if (playing) player.current.pause();
            else void player.current.play();
        }
        setPlaying(!playing);
    };
    return (
        <div className={cn('flex items-center gap-2 text-foreground')}>
            <Button
                variant="ghost"
                size="icon"
                aria-label={`${playing ? 'Pause' : url && !audio ? 'Open' : 'Play'} ${label}`}
                aria-pressed={playing}
                onClick={play}
            >
                <HugeiconsIcon icon={playing ? PauseIcon : PlayIcon} />
            </Button>
            <span className="flex-1">{label}</span>
            <Button
                variant="ghost"
                size="icon"
                aria-label={saved ? `Downloaded ${label}` : `Download ${label}`}
                onClick={() => {
                    onDownload?.();
                    setSaved(true);
                }}
            >
                <HugeiconsIcon icon={saved ? Tick02Icon : Download04Icon} />
            </Button>
            <ConfirmButton
                confirmation={{ title: `Delete ${label}?`, action: 'Delete' }}
                variant="outline-danger"
                size="icon"
                aria-label={`Delete ${label}`}
                onClick={onDelete}
            >
                <HugeiconsIcon icon={Delete02Icon} />
            </ConfirmButton>
        </div>
    );
}

function CapturePreview({
    stream,
    size,
    mirrored,
    children,
}: VariantProps<typeof screenPreviewVariants> & {
    stream: MediaStream | null;
    mirrored?: boolean;
    children?: ReactNode;
}) {
    const video = useRef<HTMLVideoElement | null>(null);
    useEffect(() => {
        if (video.current) video.current.srcObject = stream;
    }, [stream]);
    if (!stream || stream.getVideoTracks().length === 0)
        return <ScreenPreview size={size}>{children}</ScreenPreview>;
    return (
        <video
            ref={video}
            autoPlay
            muted
            playsInline
            className={cn(
                screenPreviewVariants({ size }),
                'bg-black object-contain',
                mirrored && '-scale-x-100',
            )}
        />
    );
}

export {
    CapturePreview,
    FileMedia,
    Scrubber,
    WaveSkeleton,
    PhotoPreview,
    FileImage,
    IconSlider,
    LevelMeter,
    MediaStack,
    PlayerBar,
    Playhead,
    RecordButton,
    RecorderControls,
    ScreenPreview,
    SelectionRange,
    Spectrogram,
    TakeItem,
    TakeList,
    Timecode,
    TimeScale,
    Timeline,
    Track,
    VideoFrame,
    Waveform,
};

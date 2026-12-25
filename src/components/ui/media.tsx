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
import { useCallback, useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import type { VideoLook } from '@/lib/media-edit';

import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { cn } from '@/lib/utils';
import { t } from '@/lib/language';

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
            {t(children)}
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
            aria-label={t(label)}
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
            aria-label={t('Reading the sound')}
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
    const crop = look?.crop;
    return (
        <div
            className={videoFrameVariants({ size })}
            style={{
                aspectRatio: aspect,
                ...(tall ? { width: 'auto', height: PORTRAIT_HEIGHT[size ?? 'desktop'] } : {}),
            }}
        >
            <span
                className="relative flex size-full flex-none items-center justify-center transition-transform duration-200"
                style={{
                    ...((look?.rotate ?? 0) % 180
                        ? { width: `${100 / aspect}%`, height: `${100 * aspect}%` }
                        : {}),
                    transform: `rotate(${look?.rotate ?? 0}deg) scale(${look?.flipX ? -1 : 1}, ${look?.flipY ? -1 : 1})`,
                }}
            >
                {children ?? <HugeiconsIcon icon={PlayIcon} className="size-[17px]" />}
                {look?.rotate || look?.flipX || look?.flipY ? (
                    <span className="absolute top-2 left-2.5 size-2 rounded-full bg-[#f59e0b]" />
                ) : null}
            </span>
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
                    {t(look.label)}
                </span>
            ) : null}
        </div>
    );
}

function PlayerBar({ children }: Children) {
    return (
        <div className="flex flex-none items-center gap-2 border-t border-border bg-card px-5 py-2">
            {t(children)}
        </div>
    );
}

const timecodeVariants = cva('font-mono whitespace-pre text-foreground', {
    variants: { size: { sm: 'text-xs', lg: 'text-[20px]' } },
    defaultVariants: { size: 'sm' },
});

function Timecode({ size, children }: VariantProps<typeof timecodeVariants> & Children) {
    return <span className={timecodeVariants({ size })}>{t(children)}</span>;
}

function Timeline({ children }: Children) {
    return (
        <div className="grid flex-none gap-1.5 border-t border-border bg-card px-3 py-2.5">
            {t(children)}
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
    return <div className={trackVariants({ kind })}>{t(children)}</div>;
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
                <span key={index}>{t(label)}</span>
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
    return <div className="flex items-center gap-3.5">{t(children)}</div>;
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
            aria-label={recording ? t('Stop recording') : t(label)}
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
                    aria-label={t(label)}
                    onValueChange={([next]) => onChange(next ?? 0)}
                />
            ) : (
                <Slider defaultValue={[value]} max={100} aria-label={t(label)} />
            )}
            {endIcon ? <HugeiconsIcon icon={endIcon} className="size-[17px]" /> : null}
        </span>
    );
}

function TakeList({ children }: Children) {
    return <div className="grid gap-1.5">{t(children)}</div>;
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
                aria-label={t(
                    playing ? 'Pause {{a}}' : url && !audio ? 'Open {{a}}' : 'Play {{a}}',
                    { a: label },
                )}
                aria-pressed={playing}
                onClick={play}
            >
                <HugeiconsIcon icon={playing ? PauseIcon : PlayIcon} />
            </Button>
            <span className="flex-1">{t(label)}</span>
            <Button
                variant="ghost"
                size="icon"
                aria-label={
                    saved ? t('Downloaded {{a}}', { a: label }) : t('Download {{a}}', { a: label })
                }
                onClick={() => {
                    onDownload?.();
                    setSaved(true);
                }}
            >
                <HugeiconsIcon icon={saved ? Tick02Icon : Download04Icon} />
            </Button>
            <ConfirmButton
                confirmation={{ title: t('Delete {{a}}?', { a: label }), action: 'Delete' }}
                variant="outline-danger"
                size="icon"
                aria-label={t('Delete {{a}}', { a: label })}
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
    IconSlider,
    LevelMeter,
    MediaStack,
    PlayerBar,
    Playhead,
    RecordButton,
    RecorderControls,
    ScreenPreview,
    SelectionRange,
    TakeItem,
    TakeList,
    Timecode,
    TimeScale,
    Timeline,
    Track,
    VideoFrame,
    Waveform,
};

import {
    NextIcon,
    PauseIcon,
    PlayIcon,
    PreviousIcon,
    RepeatIcon,
    VolumeHighIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { useImageUrl } from '@/features/image/image-viewer';
import { cn } from '@/lib/utils';

import type { PcmAudio } from './audio-pcm';

/** m:ss.s, as the timeline shows times. */
export const clock = (seconds: number) =>
    Math.floor(seconds / 60) + ':' + (seconds % 60).toFixed(1).padStart(4, '0');

/** A video's frames at even times, small, for the timeline's filmstrip. */
function useFilmstrip(url: string | undefined, duration: number, count = 10) {
    const [frames, setFrames] = useState<{ url: string; list: string[] }>();
    useEffect(() => {
        if (!url || !duration) return;
        let live = true;
        const video = document.createElement('video');
        video.muted = true;
        video.preload = 'auto';
        video.src = url;
        const canvas = document.createElement('canvas');
        canvas.width = 96;
        canvas.height = 54;
        const context = canvas.getContext('2d');
        void (async () => {
            const list: string[] = [];
            for (let i = 0; i < count && live && context; i++) {
                await new Promise<void>((done) => {
                    video.onseeked = () => done();
                    video.onerror = () => done();
                    video.currentTime = Math.min(duration - 0.05, ((i + 0.5) * duration) / count);
                });
                if (!live) return;
                context.drawImage(video, 0, 0, canvas.width, canvas.height);
                list.push(canvas.toDataURL('image/jpeg', 0.6));
                setFrames({ url, list: [...list] });
            }
        })();
        return () => {
            live = false;
            video.removeAttribute('src');
            video.load();
        };
    }, [url, duration, count]);
    return frames && frames.url === url ? frames.list : [];
}

/** The loudest sample, in dBFS (of the drawing decode, which is close to the file's own). */
export function peakDb(audio: PcmAudio) {
    let peak = 0;
    for (const channel of audio.channels)
        for (let i = 0; i < channel.length; i++) peak = Math.max(peak, Math.abs(channel[i]));
    return peak ? 20 * Math.log10(peak) : -Infinity;
}

/**
 * The trim editor: the media (a monitor for video), the track with the selection between yellow
 * edges and a playhead, a time ruler, and a transport bar. Drag an edge to move it; select
 * elsewhere on the track to move the playhead. Space plays, I and O set the in and out points,
 * the arrow keys step (a frame for video).
 */
export function TrimEditor({
    file,
    video,
    duration,
    start,
    end,
    change: set,
    track,
    fps = 30,
}: {
    file: File;
    video: boolean;
    duration: number;
    start: number;
    end: number;
    change: (key: 'start' | 'end', value: number) => void;
    /** The sound drawn on the track (waveform or spectrogram), when there is one. */
    track?: ReactNode;
    fps?: number;
}) {
    // Times are kept to hundredths, as the Start and End fields show them
    const change = (key: 'start' | 'end', value: number) => set(key, Math.round(value * 100) / 100);
    const url = useImageUrl(file);
    const media = useRef<HTMLVideoElement & HTMLAudioElement>(null);
    const [now, setNow] = useState(0);
    const [playing, setPlaying] = useState(false);
    const [loop, setLoop] = useState(false);
    const [volume, setVolume] = useState(0.8);
    const [drag, setDrag] = useState<'start' | 'end'>();
    const strip = useFilmstrip(video ? url : undefined, duration);
    const stop = end > 0 ? Math.min(end, duration) : duration;
    const percent = (value: number) => (value / duration) * 100 + '%';
    const step = video ? 1 / fps : 0.1;
    const setEnd = (value: number) => change('end', value >= duration - 0.005 ? 0 : value);

    // The playhead follows playback every frame, and playback keeps to the selection
    useEffect(() => {
        const element = media.current;
        if (!element || !playing) return;
        let frame = 0;
        const tick = () => {
            if (element.currentTime >= stop) {
                if (loop) element.currentTime = start;
                else {
                    element.pause();
                    element.currentTime = stop;
                }
            }
            setNow(element.currentTime);
            frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(frame);
    }, [playing, loop, start, stop]);
    useEffect(() => {
        if (media.current) media.current.volume = volume;
    }, [volume, url]);

    function seek(time: number) {
        const next = Math.max(0, Math.min(duration, time));
        if (media.current) media.current.currentTime = next;
        setNow(next);
    }
    function toggle() {
        const element = media.current;
        if (!element) return;
        if (!element.paused) return element.pause();
        if (element.currentTime < start || element.currentTime >= stop - 0.01)
            element.currentTime = start;
        void element.play();
    }
    const timeAt = (event: PointerEvent<HTMLDivElement>) => {
        const box = event.currentTarget.getBoundingClientRect();
        return Math.max(0, Math.min(1, (event.clientX - box.left) / box.width)) * duration;
    };
    const near = (event: PointerEvent<HTMLDivElement>, time: number) =>
        Math.abs(
            event.clientX -
                (event.currentTarget.getBoundingClientRect().left +
                    (time / duration) * event.currentTarget.getBoundingClientRect().width),
        ) <= 8;

    const track_ = (
        <div
            role="slider"
            aria-label="Timeline"
            aria-valuemin={0}
            aria-valuemax={duration}
            aria-valuenow={now}
            aria-valuetext={clock(now)}
            className={cn(
                'relative cursor-pointer touch-none overflow-hidden rounded-md border border-line bg-surface-2 select-none',
                video ? 'grid h-24 grid-rows-[3.5rem_1fr]' : 'min-h-40 flex-1',
            )}
            onPointerDown={(event) => {
                if (!event.isPrimary || event.button !== 0) return;
                event.currentTarget.setPointerCapture(event.pointerId);
                const which = near(event, start) ? 'start' : near(event, stop) ? 'end' : undefined;
                if (which) setDrag(which);
                else seek(timeAt(event));
            }}
            onPointerMove={(event) => {
                if (!drag) return;
                const time = timeAt(event);
                if (drag === 'start') change('start', Math.min(time, stop - 0.01));
                else setEnd(Math.max(time, start + 0.01));
            }}
            onPointerUp={() => setDrag(undefined)}
            onPointerCancel={() => setDrag(undefined)}
        >
            {video ? (
                <>
                    <div className="flex min-w-0">
                        {strip.map((frame, index) => (
                            <img
                                key={index}
                                alt=""
                                src={frame}
                                draggable={false}
                                className="h-full min-w-0 flex-1 border-r border-black/20 object-cover"
                            />
                        ))}
                    </div>
                    <div className="relative border-t border-line">
                        {track ?? (
                            <span className="grid h-full place-items-center text-[11px] text-subtle">
                                No sound to draw
                            </span>
                        )}
                    </div>
                </>
            ) : (
                track
            )}
            {/* Outside the selection is dimmed; the kept range sits between yellow edges */}
            <div
                className="pointer-events-none absolute inset-y-0 left-0 bg-black/35"
                style={{ width: percent(start) }}
            />
            <div
                className="pointer-events-none absolute inset-y-0 right-0 bg-black/35"
                style={{ width: percent(Math.max(0, duration - stop)) }}
            />
            <div
                className="pointer-events-none absolute inset-y-0 rounded-sm border-x-4 border-y-2 border-amber-400 bg-amber-300/10"
                style={{ left: percent(start), width: percent(Math.max(0, stop - start)) }}
            />
            <div
                aria-hidden
                className="pointer-events-none absolute inset-y-0 w-0.5 bg-red-500"
                style={{ left: percent(now) }}
            />
        </div>
    );

    return (
        <div
            data-guide="media-timeline"
            tabIndex={0}
            aria-label="Trim editor: Space plays, I and O set the in and out points, arrows step"
            className="flex min-h-0 flex-1 flex-col outline-none"
            onKeyDown={(event) => {
                if ((event.target as HTMLElement).closest('input, button')) return;
                const key = event.key.toLowerCase();
                if (key === ' ') toggle();
                else if (key === 'i') change('start', Math.min(now, stop - 0.01));
                else if (key === 'o') setEnd(Math.max(now, start + 0.01));
                else if (key === 'arrowleft') seek(now - step);
                else if (key === 'arrowright') seek(now + step);
                else return;
                event.preventDefault();
            }}
        >
            <div className="flex min-h-0 flex-1 flex-col justify-center gap-2 p-4">
                {url &&
                    (video ? (
                        <video
                            ref={media}
                            src={url}
                            playsInline
                            preload="metadata"
                            aria-label="Video preview"
                            onPlay={() => setPlaying(true)}
                            onPause={() => setPlaying(false)}
                            onSeeked={(event) => setNow(event.currentTarget.currentTime)}
                            onClick={toggle}
                            className="mx-auto max-h-[44vh] min-h-0 w-full max-w-3xl rounded-lg bg-slate-950"
                        />
                    ) : (
                        <audio
                            ref={media}
                            src={url}
                            preload="metadata"
                            onPlay={() => setPlaying(true)}
                            onPause={() => setPlaying(false)}
                        />
                    ))}
                {!video && track_}
                {!video && <Ruler duration={duration} />}
            </div>
            <div className="flex h-12 shrink-0 items-center gap-2 border-t border-line px-3">
                {video && (
                    <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label="Back one frame"
                        onClick={() => seek(now - step)}
                    >
                        <HugeiconsIcon icon={PreviousIcon} size={15} />
                    </Button>
                )}
                <Button
                    variant="outline"
                    size="icon-sm"
                    aria-label={playing ? 'Pause' : 'Play the selection'}
                    onClick={toggle}
                >
                    <HugeiconsIcon icon={playing ? PauseIcon : PlayIcon} size={15} />
                </Button>
                {video ? (
                    <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label="Forward one frame"
                        onClick={() => seek(now + step)}
                    >
                        <HugeiconsIcon icon={NextIcon} size={15} />
                    </Button>
                ) : (
                    <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label="Loop the selection"
                        aria-pressed={loop}
                        className={cn(loop && 'text-brand-600 dark:text-brand-300')}
                        onClick={() => setLoop(!loop)}
                    >
                        <HugeiconsIcon icon={RepeatIcon} size={15} />
                    </Button>
                )}
                <span className="font-mono text-xs whitespace-nowrap tabular-nums">
                    {clock(now)} / {clock(duration)}
                </span>
                <label className="ml-auto flex items-center gap-2">
                    <HugeiconsIcon icon={VolumeHighIcon} size={15} aria-hidden />
                    <span className="sr-only">Volume</span>
                    <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.01}
                        value={volume}
                        onChange={(event) => setVolume(Number(event.target.value))}
                        className="w-16 accent-brand-600 sm:w-24"
                    />
                </label>
            </div>
            {video && (
                <div className="grid shrink-0 gap-1 border-t border-line px-3 pt-2 pb-3">
                    {track_}
                    <Ruler duration={duration} />
                </div>
            )}
        </div>
    );
}

/** Five times under the track: the start, quarters and the end. */
function Ruler({ duration }: { duration: number }) {
    return (
        <div className="flex justify-between text-[11px] text-subtle tabular-nums">
            {[0, 0.25, 0.5, 0.75, 1].map((at) => (
                <span key={at}>{clock(at * duration)}</span>
            ))}
        </div>
    );
}

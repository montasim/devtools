import { useEffect } from 'react';
import {
    NextIcon,
    PauseIcon,
    PlayIcon,
    PreviousIcon,
    VolumeHighIcon,
    ZoomInAreaIcon,
    ZoomOutAreaIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { Button } from '@/components/ui/button';
import {
    FileMedia,
    IconSlider,
    MediaStack,
    PlayerBar,
    Playhead,
    Scrubber,
    SelectionRange,
    Timecode,
    Timeline,
    Track,
    VideoFrame,
    Waveform,
    WaveSkeleton,
} from '@/components/ui/media';
import { BarSpacer, Canvas } from '@/components/ui/workspace';
import type { WorkspaceSize } from '@/hooks/use-workspace-size';
import { useMediaResult } from '@/hooks/use-media-result';
import type { MediaPlayer } from '@/hooks/use-media-player';
import { clock } from '@/lib/media-edit';
import { barsOf, fileFacts } from '@/lib/media-peaks';

export function VideoPreview({
    size,
    file,
    player,
}: {
    size: WorkspaceSize;
    file?: File;
    player: MediaPlayer;
}) {
    const result = useMediaResult('video', fileFacts(file, player));
    const bars = size === 'phone' ? 60 : 140;
    const levels = Array.from({ length: bars }, (_, i) => result.levels(i / bars));
    const whole = file ? player.duration : result.length;
    const at = file ? (whole ? player.time / whole : 0) : result.at;
    const range: [number, number] | undefined =
        result.range && whole
            ? [Math.min(result.range[0], whole), Math.min(result.range[1], whole)]
            : undefined;
    useEffect(() => {
        player.configure({ range, rate: result.rate, muted: result.muted });
    });
    const shown = player.peaks ? barsOf(player.peaks, bars) : undefined;
    const scrub = file ? (
        <Scrubber
            value={at}
            label="Seek"
            valueText={`${clock(player.time, 2)} of ${clock(whole, 2)}`}
            onSeek={player.seek}
        />
    ) : null;
    return (
        <MediaStack onSpace={file ? player.toggle : undefined}>
            <Canvas>
                <VideoFrame size={size} time={clock(at * whole)} look={result.look}>
                    {file ? <FileMedia file={file} video onElement={player.attach} /> : undefined}
                </VideoFrame>
            </Canvas>
            <PlayerBar>
                <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Back to start"
                    disabled={!file}
                    onClick={() => player.seekTo(range?.[0] ?? 0)}
                >
                    <HugeiconsIcon icon={PreviousIcon} />
                </Button>
                <Button
                    size="icon-sm"
                    aria-label={player.playing ? 'Pause' : 'Play'}
                    disabled={!file}
                    onClick={player.toggle}
                >
                    <HugeiconsIcon icon={player.playing ? PauseIcon : PlayIcon} />
                </Button>
                <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Forward to end"
                    disabled={!file}
                    onClick={() => player.seekTo(range?.[1] ?? whole)}
                >
                    <HugeiconsIcon icon={NextIcon} />
                </Button>
                <Timecode>{`${clock(at * whole, 2)} / ${clock(whole, 2)}`}</Timecode>
                <BarSpacer />
                {file && player.peaks ? (
                    <IconSlider
                        label="Volume"
                        value={player.volume}
                        startIcon={VolumeHighIcon}
                        onChange={player.setVolume}
                    />
                ) : null}
                {size === 'phone' || file ? null : (
                    <IconSlider
                        label="Timeline zoom"
                        value={40}
                        startIcon={ZoomOutAreaIcon}
                        endIcon={ZoomInAreaIcon}
                    />
                )}
            </PlayerBar>
            <Timeline>
                <Track kind="clips">
                    {range ? (
                        <SelectionRange
                            start={(range[0] / whole) * 100}
                            end={(range[1] / whole) * 100}
                        />
                    ) : null}
                    <Playhead at={Math.min(99.5, at * 100)} />
                    {scrub}
                </Track>
                {file && player.peaks === null ? null : (
                    <Track kind="wave">
                        {file && player.peaks === undefined ? (
                            <WaveSkeleton />
                        ) : (
                            <Waveform
                                bars={bars}
                                seed={1}
                                levels={levels}
                                peaks={shown}
                                played={file ? at : undefined}
                                density={result.density}
                            />
                        )}
                        {scrub}
                    </Track>
                )}
            </Timeline>
        </MediaStack>
    );
}

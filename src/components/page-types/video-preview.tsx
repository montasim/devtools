import { useEffect } from 'react';
import {
    NextIcon,
    PauseIcon,
    PlayIcon,
    PreviousIcon,
    VolumeHighIcon,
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
import type { MediaPlayer } from '@/hooks/use-media-player';
import { clock, type MediaView } from '@/lib/media-edit';
import { barsOf } from '@/lib/media-peaks';
import { t, tMeaning } from '@/lib/language';

export function VideoPreview({
    size,
    file,
    player,
    view,
}: {
    size: WorkspaceSize;
    file: File;
    player: MediaPlayer;
    view: MediaView;
}) {
    const { range, look, rate, muted } = view;
    const bars = size === 'phone' ? 60 : 140;
    const whole = player.duration;
    const at = whole ? player.time / whole : 0;
    useEffect(() => {
        player.configure({ range, rate, muted });
    });
    const shown = player.peaks ? barsOf(player.peaks, bars) : undefined;
    const scrub = (
        <Scrubber
            value={at}
            label="Seek"
            valueText={`${clock(player.time, 2)} of ${clock(whole, 2)}`}
            onSeek={player.seek}
        />
    );
    return (
        <MediaStack onSpace={player.toggle}>
            <Canvas>
                <VideoFrame size={size} time={clock(at * whole)} look={look}>
                    <FileMedia file={file} video onElement={player.attach} />
                </VideoFrame>
            </Canvas>
            <PlayerBar>
                <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={t('Back to start')}
                    onClick={() => player.seekTo(range?.[0] ?? 0)}
                >
                    <HugeiconsIcon icon={PreviousIcon} />
                </Button>
                <Button
                    size="icon-sm"
                    aria-label={player.playing ? t('Pause') : tMeaning('Play', 'sound')}
                    onClick={player.toggle}
                >
                    <HugeiconsIcon icon={player.playing ? PauseIcon : PlayIcon} />
                </Button>
                <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={t('Forward to end')}
                    onClick={() => player.seekTo(range?.[1] ?? whole)}
                >
                    <HugeiconsIcon icon={NextIcon} />
                </Button>
                <Timecode>{`${clock(at * whole, 2)} / ${clock(whole, 2)}`}</Timecode>
                <BarSpacer />
                {player.peaks && !muted ? (
                    <IconSlider
                        label="Volume"
                        value={player.volume}
                        startIcon={VolumeHighIcon}
                        onChange={player.setVolume}
                    />
                ) : null}
            </PlayerBar>
            <Timeline>
                <Track kind="clips">
                    {range && whole ? (
                        <SelectionRange
                            start={(range[0] / whole) * 100}
                            end={(range[1] / whole) * 100}
                        />
                    ) : null}
                    <Playhead at={Math.min(99.5, at * 100)} />
                    {scrub}
                </Track>
                {player.peaks === null || muted ? null : (
                    <Track kind="wave">
                        {player.peaks === undefined ? (
                            <WaveSkeleton />
                        ) : (
                            <Waveform bars={bars} seed={1} peaks={shown} played={at} />
                        )}
                        {scrub}
                    </Track>
                )}
            </Timeline>
        </MediaStack>
    );
}

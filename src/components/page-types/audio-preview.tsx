import { useEffect, useState } from 'react';
import { PauseIcon, PlayIcon, RepeatIcon, VolumeHighIcon } from '@hugeicons/core-free-icons';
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
    TimeScale,
    Track,
    Waveform,
    WaveSkeleton,
} from '@/components/ui/media';
import { BarSpacer, Canvas } from '@/components/ui/workspace';
import type { WorkspaceSize } from '@/hooks/use-workspace-size';
import type { MediaPlayer } from '@/hooks/use-media-player';
import { clock } from '@/lib/media-edit';
import { barsOf } from '@/lib/media-peaks';
import { t, tMeaning } from '@/lib/language';

export function AudioPreview({
    size,
    file,
    player,
    range,
}: {
    size: WorkspaceSize;
    file: File;
    player: MediaPlayer;
    range?: [number, number];
}) {
    const [looping, setLooping] = useState(false);
    const bars = size === 'phone' ? 70 : 180;
    const whole = player.duration;
    const at = whole ? player.time / whole : 0;
    useEffect(() => {
        player.configure({ range, loop: looping });
    });
    const shown = player.peaks ? barsOf(player.peaks, bars) : undefined;
    return (
        <MediaStack onSpace={player.toggle}>
            <FileMedia file={file} onElement={player.attach} />
            <Canvas align="stack">
                <Track kind={size === 'phone' ? 'audio-phone' : 'audio'}>
                    {player.peaks === undefined ? (
                        <WaveSkeleton />
                    ) : (
                        <Waveform bars={bars} seed={2} peaks={shown ?? []} played={at} />
                    )}
                    {range && whole ? (
                        <SelectionRange
                            start={(range[0] / whole) * 100}
                            end={(range[1] / whole) * 100}
                        />
                    ) : null}
                    <Playhead at={Math.min(99.5, at * 100)} />
                    <Scrubber
                        value={at}
                        label="Seek"
                        valueText={`${clock(player.time, 1)} of ${clock(whole, 1)}`}
                        onSeek={player.seek}
                    />
                </Track>
                <TimeScale labels={[0, 1, 2, 3].map((part) => clock((whole * part) / 3, 1))} />
            </Canvas>
            <PlayerBar>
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
                    aria-label={range ? t('Loop the selection') : t('Loop')}
                    aria-pressed={looping}
                    onClick={() => setLooping(!looping)}
                >
                    <HugeiconsIcon icon={RepeatIcon} />
                </Button>
                <Timecode>{`${clock(at * whole, 1)} / ${clock(whole, 1)}`}</Timecode>
                <BarSpacer />
                <IconSlider
                    label="Volume"
                    value={player.volume}
                    startIcon={VolumeHighIcon}
                    onChange={player.setVolume}
                />
            </PlayerBar>
        </MediaStack>
    );
}

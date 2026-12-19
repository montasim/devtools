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
    Spectrogram,
    Timecode,
    TimeScale,
    Track,
    Waveform,
    WaveSkeleton,
} from '@/components/ui/media';
import { BarSpacer, Canvas } from '@/components/ui/workspace';
import type { WorkspaceSize } from '@/hooks/use-workspace-size';
import { useMediaResult } from '@/hooks/use-media-result';
import type { MediaPlayer } from '@/hooks/use-media-player';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { clock } from '@/lib/media-edit';
import { barsOf, fileFacts } from '@/lib/media-peaks';

export function AudioPreview({
    size,
    file,
    player,
}: {
    size: WorkspaceSize;
    file?: File;
    player: MediaPlayer;
}) {
    const result = useMediaResult('audio', fileFacts(file, player));
    const pitch = useToolIdentity()?.id === 'change-audio-speed';
    const [looping, setLooping] = useState(false);
    const bars = size === 'phone' ? 70 : 180;
    const levels = Array.from({ length: bars }, (_, i) => result.levels(i / bars));
    const whole = file ? player.duration : result.length;
    const at = file ? (whole ? player.time / whole : 0) : result.at;
    const range: [number, number] | undefined =
        result.range && whole
            ? [Math.min(result.range[0], whole), Math.min(result.range[1], whole)]
            : undefined;
    useEffect(() => {
        player.configure({
            range,
            rate: result.rate,
            muted: result.muted,
            loop: looping,
            pitch,
        });
    });
    const shown = player.peaks ? barsOf(player.peaks, bars) : undefined;
    return (
        <MediaStack onSpace={file ? player.toggle : undefined}>
            {file ? <FileMedia file={file} onElement={player.attach} /> : null}
            <Canvas align="stack">
                <Track kind={size === 'phone' ? 'audio-phone' : 'audio'}>
                    {result.spectrum ? (
                        <Spectrogram cells={result.spectrum} />
                    ) : file && player.peaks === undefined ? (
                        <WaveSkeleton />
                    ) : (
                        <Waveform
                            bars={bars}
                            seed={2}
                            levels={levels}
                            peaks={file ? (shown ?? []) : undefined}
                            played={file ? at : undefined}
                            density={result.density}
                            tint={result.tint}
                            ground={result.ground}
                        />
                    )}
                    {range ? (
                        <SelectionRange
                            start={(range[0] / whole) * 100}
                            end={(range[1] / whole) * 100}
                        />
                    ) : null}
                    <Playhead at={Math.min(99.5, at * 100)} />
                    {file ? (
                        <Scrubber
                            value={at}
                            label="Seek"
                            valueText={`${clock(player.time, 1)} of ${clock(whole, 1)}`}
                            onSeek={player.seek}
                        />
                    ) : null}
                </Track>
                <TimeScale labels={[0, 1, 2, 3].map((part) => clock((whole * part) / 3, 1))} />
            </Canvas>
            <PlayerBar>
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
                    aria-label={result.range ? 'Loop the selection' : 'Loop'}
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

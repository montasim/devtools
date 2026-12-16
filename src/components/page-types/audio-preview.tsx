import { useState } from 'react';
import { PauseIcon, PlayIcon, RepeatIcon, VolumeHighIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { Button } from '@/components/ui/button';
import {
    IconSlider,
    MediaStack,
    PlayerBar,
    Playhead,
    SelectionRange,
    Spectrogram,
    Timecode,
    TimeScale,
    Track,
    Waveform,
} from '@/components/ui/media';
import { BarSpacer, Canvas } from '@/components/ui/workspace';
import type { WorkspaceSize } from '@/hooks/use-workspace-size';
import { useMediaResult } from '@/hooks/use-media-result';
import { clock } from '@/lib/media-edit';

export function AudioPreview({ size }: { size: WorkspaceSize }) {
    const result = useMediaResult('audio');
    const [playing, setPlaying] = useState(false);
    const [looping, setLooping] = useState(false);
    const bars = size === 'phone' ? 70 : 180;
    const levels = Array.from({ length: bars }, (_, i) => result.levels(i / bars));
    const whole = result.length;
    return (
        <MediaStack>
            <Canvas align="stack">
                <Track kind={size === 'phone' ? 'audio-phone' : 'audio'}>
                    {result.spectrum ? (
                        <Spectrogram cells={result.spectrum} />
                    ) : (
                        <Waveform
                            bars={bars}
                            seed={2}
                            levels={levels}
                            density={result.density}
                            tint={result.tint}
                            ground={result.ground}
                        />
                    )}
                    {result.range ? (
                        <SelectionRange
                            start={(result.range[0] / whole) * 100}
                            end={(result.range[1] / whole) * 100}
                        />
                    ) : null}
                    <Playhead at={result.at * 100} />
                </Track>
                <TimeScale labels={[0, 1, 2, 3].map((part) => clock((whole * part) / 3))} />
            </Canvas>
            <PlayerBar>
                <Button
                    size="icon-sm"
                    aria-label={playing ? 'Pause' : 'Play'}
                    onClick={() => setPlaying(!playing)}
                >
                    <HugeiconsIcon icon={playing ? PauseIcon : PlayIcon} />
                </Button>
                <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Loop the selection"
                    aria-pressed={looping}
                    onClick={() => setLooping(!looping)}
                >
                    <HugeiconsIcon icon={RepeatIcon} />
                </Button>
                <Timecode>{`${clock(result.at * whole, 1)} / ${clock(whole, 1)}`}</Timecode>
                <BarSpacer />
                <IconSlider label="Volume" value={70} startIcon={VolumeHighIcon} />
            </PlayerBar>
        </MediaStack>
    );
}

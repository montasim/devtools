import { useState } from 'react';
import {
    NextIcon,
    PauseIcon,
    PlayIcon,
    PreviousIcon,
    ZoomInAreaIcon,
    ZoomOutAreaIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { Button } from '@/components/ui/button';
import {
    IconSlider,
    MediaStack,
    PlayerBar,
    Playhead,
    SelectionRange,
    Timecode,
    Timeline,
    Track,
    VideoFrame,
    Waveform,
} from '@/components/ui/media';
import { BarSpacer, Canvas } from '@/components/ui/workspace';
import type { WorkspaceSize } from '@/hooks/use-workspace-size';
import { useMediaResult } from '@/hooks/use-media-result';
import { clock } from '@/lib/media-edit';

export function VideoPreview({ size }: { size: WorkspaceSize }) {
    const result = useMediaResult('video');
    const [playing, setPlaying] = useState(false);
    const [moved, setMoved] = useState<number | null>(null);
    const at = moved ?? result.at;
    const bars = size === 'phone' ? 60 : 140;
    const levels = Array.from({ length: bars }, (_, i) => result.levels(i / bars));
    const whole = result.length;
    return (
        <MediaStack>
            <Canvas>
                <VideoFrame size={size} time={clock(at * whole)} look={result.look} />
            </Canvas>
            <PlayerBar>
                <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Back to start"
                    onClick={() => setMoved(0)}
                >
                    <HugeiconsIcon icon={PreviousIcon} />
                </Button>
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
                    aria-label="Forward to end"
                    onClick={() => setMoved(1)}
                >
                    <HugeiconsIcon icon={NextIcon} />
                </Button>
                <Timecode>{`${clock(at * whole, 2)} / ${clock(whole, 2)}`}</Timecode>
                <BarSpacer />
                {size === 'phone' ? null : (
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
                    {result.range ? (
                        <SelectionRange
                            start={(result.range[0] / whole) * 100}
                            end={(result.range[1] / whole) * 100}
                        />
                    ) : null}
                    <Playhead at={Math.min(99.5, at * 100)} />
                </Track>
                <Track kind="wave">
                    <Waveform bars={bars} seed={1} levels={levels} density={result.density} />
                </Track>
            </Timeline>
        </MediaStack>
    );
}

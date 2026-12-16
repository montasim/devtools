import { PlayIcon, StopIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { StatusNote } from '@/components/ui/code';
import { LevelMeter, RecorderControls, Timecode } from '@/components/ui/media';
import { InspectorSection, KeyValue } from '@/components/ui/workspace';
import { useToolValues } from '@/hooks/use-tool-values';
import { playSamples } from '@/lib/beep';
import { signalAudio, signalFacts, signalStereo } from '@/lib/signal';

export function SignalPlayer({
    kind,
    part,
}: {
    kind: string;
    part: 'controls' | 'status' | 'side';
}) {
    const ctx = useToolValues();
    const values = Object.fromEntries(
        (ctx?.fields ?? []).map((field) => [field.key, ctx?.values[field.key] ?? field.i]),
    );
    const facts = signalFacts(kind, values);
    const [playing, setPlaying] = useState(false);
    const stop = useRef<(() => void) | undefined>(undefined);
    useEffect(() => () => stop.current?.(), []);
    if (part === 'status') return <StatusNote>{facts.status}</StatusNote>;
    if (part === 'side')
        return (
            <InspectorSection title="Sound">
                {facts.facts.map(([label, value]) => (
                    <KeyValue key={label} label={label}>
                        {value}
                    </KeyValue>
                ))}
            </InspectorSection>
        );
    const volume = Math.min(100, Math.max(1, Number(values.volume) || 30));
    const play = () => {
        stop.current?.();
        if (playing) {
            setPlaying(false);
            return;
        }
        stop.current = playSamples(signalAudio(kind, values), 48_000, signalStereo(kind, values));
        setPlaying(true);
        setTimeout(() => setPlaying(false), facts.seconds * 1000);
    };
    return (
        <RecorderControls>
            <Button variant="primary" onClick={play}>
                <HugeiconsIcon icon={playing ? StopIcon : PlayIcon} />
                {playing ? 'Stop' : 'Play'}
            </Button>
            <Timecode size="lg">{`00:${facts.seconds.toFixed(1).padStart(4, '0')}`}</Timecode>
            <LevelMeter
                levels={[0.3, 0.5, 0.8, 1, 0.8, 0.5, 0.3].map((x) =>
                    Math.max(2, Math.round(x * volume * 0.24)),
                )}
            />
        </RecorderControls>
    );
}

import { PlayIcon, StopIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { StatusNote } from '@/components/ui/code';
import { RecorderControls, Timecode } from '@/components/ui/media';
import { InspectorSection, KeyValue } from '@/components/ui/workspace';
import { useToolValues } from '@/hooks/use-tool-values';
import { playSamples } from '@/lib/beep';
import { signalAudio, signalFacts, signalStereo } from '@/lib/signal';
import { t, tMeaning } from '@/lib/language';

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
                {playing ? t('Stop') : tMeaning('Play', 'sound')}
            </Button>
            <Timecode size="lg">{`00:${facts.seconds.toFixed(1).padStart(4, '0')}`}</Timecode>
        </RecorderControls>
    );
}

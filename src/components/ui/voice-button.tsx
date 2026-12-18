import { Mic01Icon, StopIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { Button } from '@/components/ui/button';
import { VoiceMeter } from '@/components/ui/voice-meter';
import { cn } from '@/lib/utils';

type Dictation = {
    listening: boolean;
    finishing: boolean;
    analyser: AnalyserNode | null;
    toggle: (before: string) => void;
};

export function VoiceButton({
    dictation,
    label,
    before,
}: {
    dictation: Dictation;
    label: string;
    before: string;
}) {
    const live = dictation.listening && !dictation.finishing;
    return (
        <span className="flex flex-none items-center gap-2">
            {live && dictation.analyser ? <VoiceMeter analyser={dictation.analyser} /> : null}
            <Button
                variant="ghost"
                size="icon"
                aria-label={live ? 'Stop and use what you said' : label}
                title={live ? 'Stop and use what you said' : label}
                aria-pressed={live}
                disabled={dictation.finishing}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => dictation.toggle(before)}
                className={cn(
                    'flex-none rounded-full',
                    live &&
                        'bg-destructive text-white hover:bg-destructive/90 hover:text-white motion-safe:animate-voice-ring',
                )}
            >
                <HugeiconsIcon icon={live ? StopIcon : Mic01Icon} className="size-[17px]" />
            </Button>
        </span>
    );
}

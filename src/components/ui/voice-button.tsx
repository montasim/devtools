import { Mic01Icon, StopIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { Button } from '@/components/ui/button';
import { VoiceMeter } from '@/components/ui/voice-meter';
import { cn } from '@/lib/utils';
import { t } from '@/lib/language';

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
    compact,
}: {
    dictation: Dictation;
    label: string;
    before: string;
    compact?: boolean;
}) {
    const live = dictation.listening && !dictation.finishing;
    return (
        <span className={cn('flex flex-none items-center', compact ? 'gap-1.5' : 'gap-2')}>
            {live && dictation.analyser ? (
                <VoiceMeter analyser={dictation.analyser} compact={compact} />
            ) : null}
            <Button
                variant="ghost"
                size={compact ? 'mini' : 'icon'}
                aria-label={live ? t('Stop and use what you said') : t(label)}
                title={live ? t('Stop and use what you said') : t(label)}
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
                <HugeiconsIcon
                    icon={live ? StopIcon : Mic01Icon}
                    className={compact ? 'size-[15px]' : 'size-[17px]'}
                />
            </Button>
        </span>
    );
}

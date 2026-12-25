import { SpeechConsent } from '@/components/ui/speech-consent';
import { VoiceButton } from '@/components/ui/voice-button';
import { useDictation, useVoiceTyping } from '@/hooks/use-dictation';
import { t } from '@/lib/language';

export function VoiceSearch({
    value,
    onValueChange,
    label,
}: {
    value: string;
    onValueChange: (value: string) => void;
    label: string;
}) {
    const voiceTyping = useVoiceTyping();
    const voice = useDictation(onValueChange);
    if (!voiceTyping && !voice.listening) return null;
    return (
        <>
            <VoiceButton
                dictation={voice}
                label={t('{{a}} by voice', { a: label })}
                before={value}
                compact
            />
            <SpeechConsent dictation={voice} />
        </>
    );
}

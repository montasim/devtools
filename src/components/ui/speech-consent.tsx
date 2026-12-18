import { ModelConsentDialog, type ModelDownload } from '@/components/ui/model-consent-dialog';
import type { ModelNeed } from '@/lib/model-consent';

export function SpeechConsent({
    dictation,
}: {
    dictation: {
        asking: ModelNeed | null;
        progress: ModelDownload | null;
        download: () => Promise<void>;
        cancel: () => void;
    };
}) {
    return dictation.asking ? (
        <ModelConsentDialog
            needs={[dictation.asking]}
            reason="Voice typing turns what you say into text on this device, as you speak. Your voice is never uploaded."
            {...(dictation.progress ? { progress: dictation.progress } : {})}
            onDownload={() => void dictation.download()}
            onClose={dictation.cancel}
        />
    ) : null;
}

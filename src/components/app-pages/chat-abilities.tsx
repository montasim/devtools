import { InformationCircleIcon } from '@hugeicons/core-free-icons';

import { GuideStep, OverlayCallout, OverlayDialog, OverlayText } from '@/components/ui/overlays';
import { t } from '@/lib/language';

const ABILITIES = [
    'Say what to do in your own words, and attach or paste what to work on: photos up to 30 MB, PDFs up to 100 MB, audio and video, or text and data up to 5 MB.',
    'It picks the DevTools tool that fits by meaning, fills in its settings from your words and runs it. “How it decided” shows why.',
    'Follow-ups keep using the last picture, recording or result in the chat. Say “the original” to go back to what you attached, or “instead” to redo the last step.',
    'Open any result in its tool beside the chat to change it by hand, or copy and download it.',
    'Your chats stay in this browser. Pin, rename, share or delete them from the list.',
];

export function ChatAbilities({ open, onClose }: { open: boolean; onClose: () => void }) {
    return (
        <OverlayDialog
            open={open}
            onOpenChange={(next) => {
                if (!next) onClose();
            }}
            title="What the chat can do"
            width={460}
        >
            {ABILITIES.map((line, index) => (
                <GuideStep key={line} number={index + 1}>
                    {line}
                </GuideStep>
            ))}
            <OverlayCallout icon={InformationCircleIcon}>
                <OverlayText kind="strong">{t('On this device:')}</OverlayText>{' '}
                {t('the model and your files stay here. Only web lookups go online.')}
            </OverlayCallout>
        </OverlayDialog>
    );
}

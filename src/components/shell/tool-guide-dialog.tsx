import { InformationCircleIcon, PlayIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { Button } from '@/components/ui/button';
import {
    GuideStep,
    OverlayCallout,
    OverlayDialog,
    OverlayLayout,
    OverlayText,
} from '@/components/ui/overlays';
import { t } from '@/lib/language';

export function ToolGuideDialog({
    title,
    steps,
    settings,
    tip = 'files stay on this device; nothing is uploaded.',
    phone,
    open,
    onClose,
    onTour,
}: {
    title: string;
    steps: string[];
    settings: string[];
    tip?: string;
    phone: boolean;
    open: boolean;
    onClose: () => void;
    onTour: () => void;
}) {
    return (
        <OverlayDialog
            open={open}
            onOpenChange={(next) => {
                if (!next) onClose();
            }}
            placement={phone ? 'right-sheet' : 'right'}
            title={t('{{a}} · Guide', { a: title })}
        >
            <OverlayLayout>
                <Button variant="primary" onClick={onTour}>
                    <HugeiconsIcon icon={PlayIcon} />
                    {t('Take the tour')}
                </Button>
            </OverlayLayout>
            <OverlayText kind="strong">{t('How to use it')}</OverlayText>
            {steps.map((step, index) => (
                <GuideStep key={step} number={index + 1}>
                    {step}
                </GuideStep>
            ))}
            {settings.length ? (
                <>
                    <OverlayText kind="strong">{t('Settings')}</OverlayText>
                    <OverlayText kind="muted">{settings.join(' · ')}</OverlayText>
                </>
            ) : null}
            <OverlayCallout icon={InformationCircleIcon}>
                <OverlayText kind="strong">{t('Tip:')}</OverlayText> {tip}
            </OverlayCallout>
        </OverlayDialog>
    );
}

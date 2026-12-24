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
            title={`${title} · Guide`}
        >
            <OverlayLayout>
                <Button variant="primary" onClick={onTour}>
                    <HugeiconsIcon icon={PlayIcon} />
                    Take the tour
                </Button>
            </OverlayLayout>
            <OverlayText kind="strong">How to use it</OverlayText>
            {steps.map((step, index) => (
                <GuideStep key={step} number={index + 1}>
                    {step}
                </GuideStep>
            ))}
            {settings.length ? (
                <>
                    <OverlayText kind="strong">Settings</OverlayText>
                    <OverlayText kind="muted">{settings.join(' · ')}</OverlayText>
                </>
            ) : null}
            <OverlayCallout icon={InformationCircleIcon}>
                <OverlayText kind="strong">Tip:</OverlayText> {tip}
            </OverlayCallout>
        </OverlayDialog>
    );
}

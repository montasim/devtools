import { InformationCircleIcon, PlayIcon, Search01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';

import { ToolBackdrop } from '@/components/app-pages/tool-backdrop';
import { AppShell } from '@/components/shell/app-shell';
import { Button } from '@/components/ui/button';
import {
    GuideStep,
    OverlayCallout,
    OverlayDialog,
    OverlayInput,
    OverlayLayout,
    OverlayText,
    TourCard,
} from '@/components/ui/overlays';

const STEPS = [
    'Paste JSON or drop a file up to 5 MB on the left',
    'Pick an indent and turn on Repair if needed',
    'Copy or download the result',
];

const TOUR = [
    {
        title: 'Put your JSON in',
        text: 'Paste JSON or drop a file up to 5 MB on the left. The formatted result appears on the right as you type.',
    },
    {
        title: 'Keep it or send it',
        text: 'Save keeps the result in your Library. Share makes a link, an email or a prompt for an AI.',
    },
    {
        title: 'Tune the output',
        text: 'Pick an indent, sort keys, or turn on Repair to fix trailing commas and quotes.',
    },
    { title: 'Take the result', text: 'Copy or download the result. ⌘⇧C copies it from anywhere.' },
    {
        title: 'Find help again',
        text: 'Press H in any tool, or ask ⌘K, to open these steps, the settings and tips whenever you need them.',
    },
];

export default function GuidePage({ state }: { state: string }) {
    const navigate = useNavigate();
    const [step, setStep] = useState(1);
    const show = (next: string) =>
        void navigate({
            to: '/design/pages/$pageId',
            params: { pageId: 'guide' },
            search: { state: next },
        });
    const leave = () => void navigate({ to: '/tools/$toolId', params: { toolId: 'json-studio' } });
    const last = step === TOUR.length - 1;
    const current = TOUR[step] ?? TOUR[0];
    return (
        <AppShell
            toolName="Guide and tour"
            page=""

            overlay={(size) =>
                state === 'empty' ? (
                    <TourCard
                        placement={size === 'phone' ? 'phone' : 'anchored'}
                        step={`Step ${step + 1} of ${TOUR.length} · ${TOUR.map((_, index) => (index <= step ? '●' : '○')).join(' ')}`}
                        title={current.title}
                    >
                        <OverlayText kind="muted">{current.text}</OverlayText>
                        <OverlayLayout>
                            <Button variant="ghost" onClick={leave}>
                                Skip the tour
                            </Button>
                            <OverlayText kind="spacer" />
                            <Button disabled={step === 0} onClick={() => setStep(step - 1)}>
                                Back
                            </Button>
                            <Button
                                variant="primary"
                                onClick={() => (last ? leave() : setStep(step + 1))}
                            >
                                {last ? 'Done' : 'Next'}
                            </Button>
                        </OverlayLayout>
                    </TourCard>
                ) : (
                    <OverlayDialog
                        placement={size === 'phone' ? 'right-sheet' : 'right'}
                        title="JSON formatter · Format"
                    >
                        <OverlayText kind="muted">
                            Make JSON readable, check it’s valid, and fix common mistakes.
                        </OverlayText>
                        <OverlayLayout>
                            <Button
                                variant="primary"
                                onClick={() => {
                                    setStep(0);
                                    show('empty');
                                }}
                            >
                                <HugeiconsIcon icon={PlayIcon} />
                                Take the tour
                            </Button>
                        </OverlayLayout>
                        <OverlayInput
                            label="Ask about this tool"
                            placeholder="Ask about this tool"
                            kind="search"
                            icon={Search01Icon}
                        />
                        <OverlayText kind="strong">How to use it</OverlayText>
                        {STEPS.map((step, index) => (
                            <GuideStep key={step} number={index + 1}>
                                {step}
                            </GuideStep>
                        ))}
                        <OverlayText kind="strong">Settings</OverlayText>
                        <OverlayText kind="muted">
                            Indent · Sort keys · Repair · Escape unicode
                        </OverlayText>
                        <OverlayCallout icon={InformationCircleIcon}>
                            <OverlayText kind="strong">Tip:</OverlayText> ⌘⇧C copies the result from
                            anywhere on the page.
                        </OverlayCallout>
                    </OverlayDialog>
                )
            }
        >
            {(size) => <ToolBackdrop size={size} />}
        </AppShell>
    );
}

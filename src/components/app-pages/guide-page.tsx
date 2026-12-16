import { InformationCircleIcon, PlayIcon, Search01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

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
    'Paste JSON or drop a file on the left',
    'Pick an indent and turn on Repair if needed',
    'Copy or download the result',
];

export default function GuidePage({ state }: { state: string }) {
    return (
        <AppShell
            toolName="Guide and tour"
            page=""

            overlay={(size) =>
                state === 'empty' ? (
                    <TourCard
                        placement={size === 'phone' ? 'phone' : 'anchored'}
                        step="Step 2 of 5 · ● ● ○ ○ ○"
                        title="Keep it or send it"
                    >
                        <OverlayText kind="muted">
                            Save keeps the result in your Library. Share makes a link, an email or a
                            prompt for an AI.
                        </OverlayText>
                        <OverlayLayout>
                            <Button variant="ghost">Skip the tour</Button>
                            <OverlayText kind="spacer" />
                            <Button>Back</Button>
                            <Button variant="primary">Next</Button>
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
                            <Button variant="primary">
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

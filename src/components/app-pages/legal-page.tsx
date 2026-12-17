import {
    ArrowLeft02Icon,
    Delete02Icon,
    Download04Icon,
    File01Icon,
    Globe02Icon,
    Image01Icon,
    InformationCircleIcon,
    Shield01Icon,
    Sun03Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useNavigate } from '@tanstack/react-router';
import { useState, type ReactNode } from 'react';

import { AppShell } from '@/components/shell/app-shell';
import { Button } from '@/components/ui/button';
import {
    BareTopBar,
    FaultStrong,
    LegalArticle,
    LegalBody,
    LegalCallout,
    LegalContents,
    LegalContentsLabel,
    LegalContentsMenu,
    LegalContentsRow,
    LegalGlance,
    LegalHeader,
    LegalHelpCard,
    LegalPhoneBar,
    LegalProgress,
    LegalSection,
    PlainPageBody,
} from '@/components/ui/misc-pages';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useTheme } from '@/hooks/use-theme';

const SECTIONS = {
    privacy: [
        'Local Tools',
        'Browser Storage and Request Data',
        'Shared Results, Short Links, and Webhooks',
        'API, MCP, and Network Tools',
        'Hosting, Email, and Integrations',
        'Managing Links, Keys, and Local Data',
        'Your Privacy Rights',
        'Contact Us',
    ],
    terms: [
        'Agreement to Terms',
        'What We Provide',
        'Your Responsibilities',
        'Your Content and the Source Code',
        'Warranties and Accuracy',
        'Limitation of Liability',
        'Stopping Use and Restricted Access',
        'Contact Us',
    ],
};

const GLANCE = [
    {
        icon: Image01Icon,
        title: 'Your files stay here',
        detail: 'Images, PDFs, audio and video never leave your browser.',
    },
    {
        icon: Globe02Icon,
        title: 'Some things reach our server',
        detail: 'Saving to a link, shortening, the API and network lookups.',
    },
    {
        icon: Shield01Icon,
        title: 'No accounts, no ad tracking',
        detail: 'Nothing follows you to other sites.',
    },
    {
        icon: Delete02Icon,
        title: 'You can remove it all',
        detail: 'Stop links, revoke keys, clear this browser’s data.',
    },
];

export default function LegalPage({ state }: { state: string }) {
    const navigate = useNavigate();
    const { cycle } = useTheme();
    const [picked, setPicked] = useState<'privacy' | 'terms' | null>(null);
    const doc = picked ?? (state === 'terms' || state === 'terms-document' ? 'terms' : 'privacy');
    const sections = SECTIONS[doc];
    const current = doc === 'terms' ? 4 : 1;
    const rows = sections.map((title, index) => (
        <LegalContentsRow
            key={title}
            number={index + 1}
            title={title}
            state={index === current ? 'current' : index < current ? 'read' : undefined}
        />
    ));
    const switcher = (
        <ToggleGroup
            type="single"
            width="stretch"
            value={doc}
            aria-label="Document"
            onValueChange={(next) => {
                if (next === 'privacy' || next === 'terms') setPicked(next);
            }}
        >
            <ToggleGroupItem value="privacy">Privacy</ToggleGroupItem>
            <ToggleGroupItem value="terms">Terms</ToggleGroupItem>
        </ToggleGroup>
    );
    const article = (compact: boolean): ReactNode => (
        <LegalArticle compact={compact}>
            {state === 'terms' ? (
                <LegalCallout icon={InformationCircleIcon}>
                    You followed a link to the <FaultStrong>Disclaimer</FaultStrong>; it’s now
                    section 5 of the Terms.
                </LegalCallout>
            ) : null}
            <LegalHeader
                title={doc === 'terms' ? 'Terms of Service' : 'Privacy Policy'}
                compact={compact}
                switcher={compact ? switcher : null}
                actions={
                    compact ? null : (
                        <>
                            <Button size="sm" onClick={() => window.print()}>
                                <HugeiconsIcon icon={Download04Icon} />
                                PDF
                            </Button>
                            <Button size="sm" onClick={() => window.print()}>
                                <HugeiconsIcon icon={File01Icon} />
                                Print
                            </Button>
                        </>
                    )
                }
            />
            {doc === 'privacy' ? (
                <>
                    <LegalGlance items={GLANCE} />
                    <LegalSection
                        number={1}
                        title={sections[0]}
                        summary="tools that work on files run in your browser; the files are never uploaded."
                        compact={compact}
                    >
                        Images, PDFs, audio, video and other files you open are read and written on
                        your device. The pages that do this say so under their name…
                    </LegalSection>
                    <LegalSection
                        number={2}
                        title={sections[1]}
                        summary="this browser keeps your Library, settings and recent work; our server sees normal request data."
                        compact={compact}
                    >
                        Saved items, shared-link records and preferences are kept in this browser’s
                        storage. When a page loads, our host receives the address, your IP and the
                        browser name…
                    </LegalSection>
                </>
            ) : (
                <>
                    <LegalSection
                        number={4}
                        title={sections[3]}
                        summary="what you make is yours; the code is open source under its licence."
                        compact={compact}
                    >
                        …
                    </LegalSection>
                    <LegalSection
                        number={5}
                        title={sections[4]}
                        summary="results are worked out carefully but not guaranteed; check anything important."
                        compact={compact}
                        highlight
                    >
                        The tools are provided as they are. Calculations, conversions and checks can
                        be wrong for unusual input…
                    </LegalSection>
                </>
            )}
        </LegalArticle>
    );
    return (
        <AppShell toolName="Privacy and terms" page="" bare>
            {(size) => {
                const phone = size === 'phone';
                return (
                    <PlainPageBody>
                        <BareTopBar>
                            {phone ? null : (
                                <Button variant="ghost" onClick={() => void navigate({ to: '/' })}>
                                    <HugeiconsIcon icon={ArrowLeft02Icon} />
                                    Back to the tools
                                </Button>
                            )}
                            <Button variant="ghost" aria-label="Switch theme" onClick={cycle}>
                                <HugeiconsIcon icon={Sun03Icon} />
                            </Button>
                        </BareTopBar>
                        {phone ? (
                            <LegalPhoneBar
                                position="2 of 8"
                                title={sections[current]}
                                open={state === 'menu'}
                                progress={28}
                            />
                        ) : (
                            <LegalProgress value={28} />
                        )}
                        <LegalBody>
                            {size === 'desktop' ? (
                                <LegalContents>
                                    {switcher}
                                    <LegalContentsLabel>On this page</LegalContentsLabel>
                                    {rows}
                                    <LegalHelpCard />
                                </LegalContents>
                            ) : null}
                            {article(phone)}
                            {state === 'menu' && phone ? (
                                <LegalContentsMenu>{rows}</LegalContentsMenu>
                            ) : null}
                        </LegalBody>
                    </PlainPageBody>
                );
            }}
        </AppShell>
    );
}

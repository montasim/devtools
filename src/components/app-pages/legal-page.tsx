import {
    Delete02Icon,
    Download04Icon,
    File01Icon,
    Globe02Icon,
    Image01Icon,
    InformationCircleIcon,
    Shield01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';

import { LegalBlocks } from '@/components/app-pages/legal-blocks';
import { AppShell } from '@/components/shell/app-shell';
import { Button } from '@/components/ui/button';
import {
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
import { PRIVACY, readMinutes, TERMS } from '@/lib/legal-content';
import { t } from '@/lib/language';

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

const CONTACT_URL = 'https://montasim.dev/projects/devtools/contact';

export default function LegalPage({ state }: { state: string }) {
    const [picked, setPicked] = useState<'privacy' | 'terms' | null>(null);
    const kind = picked ?? (state === 'terms' || state === 'terms-document' ? 'terms' : 'privacy');
    const doc = kind === 'terms' ? TERMS : PRIVACY;
    const sections = doc.sections;
    const [reading, setReading] = useState({ current: 0, progress: 0 });
    const [menu, setMenu] = useState(state === 'menu');
    const current = reading.current;
    const aimed = useRef<number | null>(null);
    const lastTop = useRef(0);
    const jump = (index: number) => {
        setMenu(false);
        aimed.current = index;
        setReading((now) => ({ ...now, current: index }));
        document.getElementById(sections[index]?.id ?? '')?.scrollIntoView({ block: 'start' });
    };
    const follow = (progress: number, scrolled: number) => {
        const back = scrolled < lastTop.current;
        lastTop.current = scrolled;
        const box = document.querySelector<HTMLElement>('[data-slot=legal-scroll]');
        const top = box?.getBoundingClientRect().top ?? 0;
        let at = 0;
        sections.forEach((section, index) => {
            const place = document.getElementById(section.id)?.getBoundingClientRect().top;
            if (place !== undefined && place - top <= 24) at = index;
        });
        const end = progress > 99;
        const aim =
            !end && (back || (aimed.current !== null && at >= aimed.current))
                ? null
                : aimed.current;
        aimed.current = aim;
        const shown = end ? (aim ?? sections.length - 1) : aim !== null && at < aim ? aim : at;
        setReading({ current: shown, progress });
    };
    useEffect(() => {
        const index = sections.findIndex((section) => `#${section.id}` === window.location.hash);
        if (index < 0) return;
        const go = () => {
            aimed.current = index;
            setReading((now) => ({ ...now, current: index }));
            document
                .getElementById(sections[index]?.id ?? '')
                ?.scrollIntoView({ block: 'start', behavior: 'instant' });
        };
        const frame = window.requestAnimationFrame(go);
        const settled = window.setTimeout(go, 500);
        return () => {
            window.cancelAnimationFrame(frame);
            window.clearTimeout(settled);
        };
    }, [sections]);
    const rows = sections.map((section, index) => (
        <LegalContentsRow
            key={section.id}
            number={index + 1}
            title={section.title}
            state={index === current ? 'current' : index < current ? 'read' : undefined}
            onClick={() => jump(index)}
        />
    ));
    const switcher = (
        <ToggleGroup
            type="single"
            width="full"
            value={kind}
            aria-label={t('Document')}
            onValueChange={(next) => {
                if (next === 'privacy' || next === 'terms') {
                    setPicked(next);
                    window.history.replaceState(
                        null,
                        '',
                        window.location.pathname + window.location.search,
                    );
                    setReading({ current: 0, progress: 0 });
                    aimed.current = null;
                    document
                        .querySelector('[data-slot=legal-scroll]')
                        ?.scrollTo({ top: 0, behavior: 'instant' });
                }
            }}
        >
            <ToggleGroupItem value="privacy">{t('Privacy')}</ToggleGroupItem>
            <ToggleGroupItem value="terms">{t('Terms')}</ToggleGroupItem>
        </ToggleGroup>
    );
    const article = (compact: boolean, docked: boolean): ReactNode => (
        <LegalArticle
            compact={compact}
            onScroll={follow}
            header={
                <>
                    {state === 'terms' ? (
                        <LegalCallout icon={InformationCircleIcon}>
                            {t('You followed a link to the')}{' '}
                            <FaultStrong>{t('Disclaimer')}</FaultStrong>
                            {t('; it’s now section 5 of the Terms.')}
                        </LegalCallout>
                    ) : null}
                    <LegalHeader
                        title={doc.title}
                        updated={doc.updated}
                        minutes={readMinutes(doc)}
                        compact={compact}
                        switcher={docked ? null : switcher}
                        actions={
                            compact ? null : (
                                <>
                                    <Button size="sm" onClick={() => window.print()}>
                                        <HugeiconsIcon icon={Download04Icon} />
                                        {t('PDF')}
                                    </Button>
                                    <Button size="sm" onClick={() => window.print()}>
                                        <HugeiconsIcon icon={File01Icon} />
                                        {t('Print')}
                                    </Button>
                                </>
                            )
                        }
                    />
                </>
            }
        >
            {kind === 'privacy' ? <LegalGlance items={GLANCE} /> : null}
            {sections.map((section, index) => (
                <LegalSection
                    key={section.id}
                    id={section.id}
                    number={index + 1}
                    title={section.title}
                    summary={section.summary}
                    compact={compact}
                    highlight={state === 'terms' && section.id === 'disclaimer'}
                >
                    <LegalBlocks blocks={section.blocks} />
                </LegalSection>
            ))}
        </LegalArticle>
    );
    return (
        <AppShell toolName="Privacy and terms" page="" rail>
            {(size) => {
                const phone = size === 'phone';
                const docked = size === 'desktop';
                return (
                    <PlainPageBody>
                        {!docked ? (
                            <LegalPhoneBar
                                position={`${current + 1} of ${sections.length}`}
                                title={sections[current]?.title ?? ''}
                                open={menu}
                                progress={reading.progress}
                                onClick={() => setMenu(!menu)}
                            />
                        ) : (
                            <LegalProgress value={reading.progress} />
                        )}
                        <LegalBody>
                            {size === 'desktop' ? (
                                <LegalContents>
                                    {switcher}
                                    <LegalContentsLabel>{t('On this page')}</LegalContentsLabel>
                                    {rows}
                                    <LegalHelpCard
                                        onContact={() =>
                                            window.open(CONTACT_URL, '_blank', 'noopener')
                                        }
                                    />
                                </LegalContents>
                            ) : null}
                            {article(phone, docked)}
                            {menu && !docked ? <LegalContentsMenu>{rows}</LegalContentsMenu> : null}
                        </LegalBody>
                    </PlainPageBody>
                );
            }}
        </AppShell>
    );
}

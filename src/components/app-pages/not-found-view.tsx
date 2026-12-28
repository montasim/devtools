import { HugeiconsIcon } from '@hugeicons/react';
import { useNavigate } from '@tanstack/react-router';
import { useEffect } from 'react';

import { SearchField } from '@/components/shell/search-field';
import { Button } from '@/components/ui/button';
import { ToolCard, ToolSection } from '@/components/ui/launcher';
import {
    PageState,
    PageStateActions,
    PageStateAddress,
    PageStateEnterKey,
    PageStateLink,
    PageStateNote,
    PageStateSection,
    PageStateText,
} from '@/components/ui/page-state';
import { ToolArt } from '@/components/ui/tool-art';
import { pageGuess, toolGuesses } from '@/lib/address-guess';
import { PAGE_PATHS, isPageLabel } from '@/lib/app-routes';
import { ArrowLeft02Icon } from '@/lib/arrow-icons';
import { TOOL_TOTAL, isAiTool, toolDescription } from '@/lib/catalog';
import { reportIssue } from '@/lib/report-issue';
import { toolArt } from '@/lib/tool-art';
import { t } from '@/lib/language';

export function NotFoundView({ address }: { address: string }) {
    const navigate = useNavigate();
    const openTool = (toolId: string) =>
        void navigate({ to: '/tools/$toolId', params: { toolId } });
    const guess = pageGuess(address);
    const { found, hits } = toolGuesses(address);
    const main = guess ?? { label: 'Home', href: '/' };
    useEffect(() => {
        const pick = (event: KeyboardEvent) => {
            if (event.key === 'Enter' && event.target === document.body)
                void navigate({ href: main.href });
        };
        window.addEventListener('keydown', pick);
        return () => window.removeEventListener('keydown', pick);
    }, [main.href, navigate]);
    const cards = hits.map((hit) => (
        <ToolCard
            key={hit.tool.id}
            art={<ToolArt recipe={toolArt(hit.tool, hit.group.id, hit.section.name)} />}
            title={hit.tool.name}
            detail={toolDescription(hit.tool.id)}
            ai={isAiTool(hit.tool.id)}
            onClick={() => openTool(hit.tool.id)}
        />
    ));
    const title = found ? 'Tools that match the address' : 'Popular tools';
    return (
        <PageState
            scene="missing"
            address={address}
            code="404"
            title={
                guess
                    ? t('Were you looking for {{a}}?', { a: guess.label })
                    : 'We looked, but it’s not here'
            }
        >
            <PageStateText>
                {t('There’s nothing at')} <PageStateAddress>{address}</PageStateAddress>.{' '}
                {guess
                    ? t('The address looks like a typing slip.')
                    : t('Check the address for a typing slip, or search for what you need.')}
            </PageStateText>
            <PageStateActions>
                <Button variant="primary" onClick={() => void navigate({ href: main.href })}>
                    {guess ? t('Open {{a}}', { a: guess.label }) : t('Go to Home')}
                    <PageStateEnterKey />
                </Button>
                <Button onClick={() => window.history.back()}>
                    <HugeiconsIcon icon={ArrowLeft02Icon} />
                    {t('Go back')}
                </Button>
                {guess ? (
                    <Button onClick={() => void navigate({ to: '/' })}>{t('Home')}</Button>
                ) : null}
            </PageStateActions>
            <SearchField
                placement="page"
                label="Search tools and pages"
                placeholder={t('Search {{a}} tools, or describe what you need', { a: TOOL_TOTAL })}
                onTool={openTool}
                onPage={(label) => {
                    if (isPageLabel(label)) void navigate({ href: PAGE_PATHS[label] });
                }}
            />
            <PageStateSection>
                <ToolSection title={title} columns="three">
                    {cards}
                </ToolSection>
            </PageStateSection>
            <PageStateNote>
                {t('Followed a link from our site?')}{' '}
                <PageStateLink
                    onClick={() =>
                        reportIssue(`Broken link to ${address}`, [`Address: ${address}`])
                    }
                >
                    {t('Report the broken link')}
                </PageStateLink>
            </PageStateNote>
        </PageState>
    );
}

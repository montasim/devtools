import { ArrowLeft02Icon } from '@hugeicons/core-free-icons';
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
import { TOOL_TOTAL, isAiTool, toolDescription } from '@/lib/catalog';
import { reportIssue } from '@/lib/report-issue';
import { toolArt } from '@/lib/tool-art';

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
            title={guess ? `Were you looking for ${guess.label}?` : 'We looked, but it’s not here'}
        >
            <PageStateText>
                There’s nothing at <PageStateAddress>{address}</PageStateAddress>.{' '}
                {guess
                    ? 'The address looks like a typing slip.'
                    : 'Check the address for a typing slip, or search for what you need.'}
            </PageStateText>
            <PageStateActions>
                <Button variant="primary" onClick={() => void navigate({ href: main.href })}>
                    {guess ? `Open ${guess.label}` : 'Go to Home'}
                    <PageStateEnterKey />
                </Button>
                <Button onClick={() => window.history.back()}>
                    <HugeiconsIcon icon={ArrowLeft02Icon} />
                    Go back
                </Button>
                {guess ? <Button onClick={() => void navigate({ to: '/' })}>Home</Button> : null}
            </PageStateActions>
            <SearchField
                placement="page"
                label="Search tools and pages"
                placeholder={`Search ${TOOL_TOTAL} tools, or describe what you need`}
                onTool={openTool}
                onPage={(label) => {
                    if (isPageLabel(label)) void navigate({ to: PAGE_PATHS[label] });
                }}
            />
            <PageStateSection>
                <ToolSection title={title} columns="three">
                    {cards}
                </ToolSection>
            </PageStateSection>
            <PageStateNote>
                Followed a link from our site?{' '}
                <PageStateLink
                    onClick={() =>
                        reportIssue(`Broken link to ${address}`, [`Address: ${address}`])
                    }
                >
                    Report the broken link
                </PageStateLink>
            </PageStateNote>
        </PageState>
    );
}

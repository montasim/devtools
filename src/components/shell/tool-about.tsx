import {
    ArrowRight01Icon,
    BlurIcon,
    Bookmark01Icon,
    CircleIcon,
    CropIcon,
    Download04Icon,
    HelpCircleIcon,
    Image01Icon,
    PaintBoardIcon,
    SquareLock02Icon,
    TextFontIcon,
} from '@hugeicons/core-free-icons';
import type { IconSvgElement } from '@hugeicons/react';
import { useNavigate } from '@tanstack/react-router';
import { useEffect, useId, useState } from 'react';

import { TOOLKIT, artFor } from '@/components/app-pages/home-data';
import { SOCIAL_DESIGN_TOOLS } from '@/components/page-types/social-design-tools';
import {
    AboutArtPanel,
    AboutBlock,
    AboutColumn,
    AboutFacts,
    AboutFaqAside,
    AboutFaqItem,
    AboutFaqLayout,
    AboutLead,
    AboutMore,
    AboutStepTab,
    AboutStepper,
} from '@/components/ui/about-section';
import { FaqArt, PostStepArt } from '@/components/ui/art-post-steps';
import { HomeSection, HomeSectionTitle, ToolCard, ToolSection } from '@/components/ui/launcher';
import { GuideStep } from '@/components/ui/overlays';
import { ToolArt } from '@/components/ui/tool-art';
import { useInView } from '@/hooks/use-in-view';
import { motionAllowed } from '@/lib/appearance';
import { findTool, isAiTool, toolDescription, type ToolHit } from '@/lib/catalog';
import { toolAboutFor } from '@/lib/tool-about';
import { ART_HUES, toolArt } from '@/lib/tool-art';

const SHOWN = 8;
const STAGE_SECONDS = 5;

const ICONS: Record<string, IconSvgElement> = {
    size: CropIcon,
    background: PaintBoardIcon,
    text: TextFontIcon,
    download: Download04Icon,
    privacy: SquareLock02Icon,
    photo: Image01Icon,
    soft: BlurIcon,
    round: CircleIcon,
    save: Bookmark01Icon,
};

const iconOf = (name: string) => ICONS[name] ?? HelpCircleIcon;

export function ToolAbout({ hit }: { hit: ToolHit }) {
    const navigate = useNavigate();
    const id = useId().replace(/[^a-zA-Z0-9]/g, '');
    const [stage, setStage] = useState(0);
    const [chosen, setChosen] = useState(false);
    const [opened, setOpened] = useState(0);
    const [stepperRef, seen] = useInView<HTMLDivElement>();
    const about = toolAboutFor(hit.tool.id);
    const count = about?.stages.length ?? 0;
    const playing = seen && !chosen && count > 1 && motionAllowed();
    useEffect(() => {
        if (!playing) return;
        const timer = window.setTimeout(
            () => setStage((now) => (now + 1) % count),
            STAGE_SECONDS * 1000,
        );
        return () => window.clearTimeout(timer);
    }, [playing, stage, count]);
    if (!about) return null;
    const hue = artFor(hit.tool.id)?.hue ?? ART_HUES.slate;
    const steps = SOCIAL_DESIGN_TOOLS[hit.tool.id]?.guide.steps ?? [];
    const related = hit.section.tools
        .filter((tool) => tool.id !== hit.tool.id)
        .map((tool) => findTool(tool.id))
        .filter((one): one is ToolHit => Boolean(one))
        .slice(0, SHOWN);
    const popular = TOOLKIT.map((item) => findTool(item.tool))
        .filter((one): one is ToolHit => Boolean(one) && one?.tool.id !== hit.tool.id)
        .slice(0, SHOWN);
    const open = (toolId: string) => void navigate({ to: '/tools/$toolId', params: { toolId } });
    const card = (one: ToolHit) => (
        <ToolCard
            key={one.tool.id}
            art={<ToolArt recipe={toolArt(one.tool, one.group.id, one.section.name)} />}
            title={one.tool.name}
            detail={toolDescription(one.tool.id)}
            ai={isAiTool(one.tool.id)}
            onClick={() => open(one.tool.id)}
        />
    );
    const shown = about.stages[stage];
    return (
        <AboutColumn label={`About ${hit.tool.name}`}>
            <AboutBlock>
                <HomeSection title={<HomeSectionTitle>{about.title}</HomeSectionTitle>} />
                <AboutLead>{about.lead}</AboutLead>
                <AboutStepper
                    ref={stepperRef}
                    art={
                        <AboutArtPanel
                            id={`${id}-stage`}
                            label={shown ? `Step ${stage + 1}: ${shown[0]}` : ''}
                            hue={hue}
                            panel
                        >
                            <PostStepArt key={stage} stage={stage} uid={id} />
                        </AboutArtPanel>
                    }
                >
                    {about.stages.map(([title, text], index) => (
                        <AboutStepTab
                            key={title}
                            number={index + 1}
                            title={title}
                            text={text}
                            active={index === stage}
                            playing={playing}
                            seconds={STAGE_SECONDS}
                            controls={`${id}-stage`}
                            onSelect={() => {
                                setChosen(true);
                                setStage(index);
                            }}
                        />
                    ))}
                </AboutStepper>
                <AboutFacts
                    facts={about.facts.map(([term, detail, icon]) => ({
                        term,
                        detail,
                        icon: iconOf(icon),
                    }))}
                />
                {steps.length ? (
                    <AboutMore label={`Every step in detail · ${steps.length}`}>
                        {steps.map((step, index) => (
                            <GuideStep key={step} number={index + 1}>
                                {step}
                            </GuideStep>
                        ))}
                    </AboutMore>
                ) : null}
            </AboutBlock>
            <AboutBlock>
                <HomeSection
                    title={<HomeSectionTitle>Questions</HomeSectionTitle>}
                    aside={`${about.faq.length} answers`}
                />
                <AboutFaqLayout
                    aside={
                        <AboutFaqAside
                            art={
                                <AboutArtPanel
                                    id={`${id}-faq`}
                                    label="A question and its answer"
                                    hue={hue}
                                >
                                    <FaqArt />
                                </AboutArtPanel>
                            }
                            title="Answered from how the tool works"
                            text="Each answer matches what this page really does. For every setting, open Guide in the task bar."
                        />
                    }
                >
                    {about.faq.map(([question, answer, icon], index) => (
                        <AboutFaqItem
                            key={question}
                            icon={iconOf(icon)}
                            question={question}
                            open={opened === index}
                            onOpenChange={(next) => setOpened(next ? index : -1)}
                        >
                            {answer}
                        </AboutFaqItem>
                    ))}
                </AboutFaqLayout>
            </AboutBlock>
            {related.length ? (
                <AboutBlock>
                    <HomeSection
                        title={<HomeSectionTitle>Related tools</HomeSectionTitle>}
                        aside={`All ${hit.group.label} tools`}
                        icon={ArrowRight01Icon}
                        onAside={() =>
                            void navigate({
                                to: '/browse/$groupId',
                                params: { groupId: hit.group.id },
                            })
                        }
                    />
                    <ToolSection fewOnPhone>{related.map(card)}</ToolSection>
                </AboutBlock>
            ) : null}
            <AboutBlock>
                <HomeSection title={<HomeSectionTitle>Popular tools</HomeSectionTitle>} />
                <ToolSection fewOnPhone>{popular.map(card)}</ToolSection>
            </AboutBlock>
        </AboutColumn>
    );
}

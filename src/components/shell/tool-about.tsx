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
    Search01Icon,
    Settings02Icon,
    SquareLock02Icon,
    TextFontIcon,
} from '@hugeicons/core-free-icons';
import type { IconSvgElement } from '@hugeicons/react';
import { useNavigate } from '@tanstack/react-router';
import { useEffect, useId, useState } from 'react';

import { TOOLKIT, artFor } from '@/components/app-pages/home-data';
import {
    AboutBlock,
    AboutCard,
    AboutCardBadge,
    AboutCards,
    AboutChip,
    AboutColumn,
    AboutFacts,
    AboutLead,
    AboutMore,
    AboutSetting,
    AboutSettingGroup,
    AboutSwatch,
} from '@/components/ui/about-section';
import { FaqScene } from '@/components/ui/art-faq';
import { PostStepArt } from '@/components/ui/art-post-steps';
import { HomeSection, HomeSectionTitle, ToolCard, ToolSection } from '@/components/ui/launcher';
import { ToolArt } from '@/components/ui/tool-art';
import { useInView } from '@/hooks/use-in-view';
import { useOpenSearch } from '@/hooks/use-open-search';
import { motionAllowed } from '@/lib/appearance';
import { findTool, isAiTool, toolDescription, type ToolHit } from '@/lib/catalog';
import { aboutSettingsFor, toolAboutFor } from '@/lib/tool-about';
import { ART_HUES, toolArt } from '@/lib/tool-art';

const SHOWN = 8;
const STEP_SECONDS = 4;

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
    const openSearch = useOpenSearch();
    const about = toolAboutFor(hit.tool.id);
    const [stepsRef, seen] = useInView<HTMLDivElement>();
    const [step, setStep] = useState(0);
    const count = about?.stages.length ?? 0;
    const playing = seen && count > 1 && motionAllowed();
    useEffect(() => {
        if (!playing) return;
        const timer = window.setTimeout(
            () => setStep((now) => (now + 1) % count),
            STEP_SECONDS * 1000,
        );
        return () => window.clearTimeout(timer);
    }, [playing, step, count]);
    if (!about) return null;
    const hue = artFor(hit.tool.id)?.hue ?? ART_HUES.slate;
    const settings = aboutSettingsFor(hit.tool.id);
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
    return (
        <AboutColumn label={`About ${hit.tool.name}`}>
            <AboutBlock>
                <HomeSection
                    title={<HomeSectionTitle size="large">{about.title}</HomeSectionTitle>}
                />
                <AboutLead>{about.lead}</AboutLead>
                <AboutCards columns="four" ref={stepsRef}>
                    {about.stages.map(([title, text], index) => (
                        <AboutCard
                            key={title}
                            art={<PostStepArt stage={index} uid={id} />}
                            hue={hue}
                            badge={
                                <AboutCardBadge number={index + 1} label={`Step ${index + 1}`} />
                            }
                            title={title}
                            next={index < about.stages.length - 1}
                            playing={playing && index === step}
                            seconds={STEP_SECONDS}
                        >
                            {text}
                        </AboutCard>
                    ))}
                </AboutCards>
                <AboutFacts
                    facts={about.facts.map(([term, detail, icon]) => ({
                        term,
                        detail,
                        icon: iconOf(icon),
                    }))}
                />
                {settings.length ? (
                    <AboutMore
                        icon={Settings02Icon}
                        title="Every setting"
                        detail={`${settings.reduce((sum, group) => sum + group.settings.length, 0)} settings by their names on the page. A highlighted choice is where it starts.`}
                    >
                        {settings.map((group) => (
                            <AboutSettingGroup
                                key={group.name}
                                icon={iconOf(group.icon)}
                                title={group.name}
                                count={group.settings.length}
                            >
                                {group.settings.map((one) => (
                                    <AboutSetting key={one.label} label={one.label} when={one.when}>
                                        {one.kind === 'choice' ? (
                                            one.choices.map((choice) => (
                                                <AboutChip
                                                    key={choice}
                                                    first={choice === one.first}
                                                >
                                                    {choice}
                                                </AboutChip>
                                            ))
                                        ) : one.kind === 'color' ? (
                                            <AboutSwatch color={one.detail} />
                                        ) : (
                                            one.detail
                                        )}
                                    </AboutSetting>
                                ))}
                            </AboutSettingGroup>
                        ))}
                    </AboutMore>
                ) : null}
            </AboutBlock>
            <AboutBlock>
                <HomeSection
                    title={<HomeSectionTitle size="large">Questions</HomeSectionTitle>}
                    aside="Ask something else"
                    icon={Search01Icon}
                    onAside={() => openSearch(hit.tool.name)}
                />
                <AboutCards>
                    {about.faq.map(([question, answer, icon], index) => (
                        <AboutCard
                            key={question}
                            art={<FaqScene kind={icon} uid={id} />}
                            hue={hue}
                            badge={
                                <AboutCardBadge
                                    icon={iconOf(icon)}
                                    number={index + 1}
                                    label={String(index + 1).padStart(2, '0')}
                                />
                            }
                            title={question}
                            span={
                                index === 0
                                    ? 'feature'
                                    : index === about.faq.length - 1 &&
                                        (about.faq.length + 1) % 3 === 2
                                      ? 'fill'
                                      : 'one'
                            }
                        >
                            {answer}
                        </AboutCard>
                    ))}
                </AboutCards>
            </AboutBlock>
            {related.length ? (
                <AboutBlock>
                    <HomeSection
                        title={<HomeSectionTitle size="large">Related tools</HomeSectionTitle>}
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
                <HomeSection
                    title={<HomeSectionTitle size="large">Popular tools</HomeSectionTitle>}
                />
                <ToolSection fewOnPhone>{popular.map(card)}</ToolSection>
            </AboutBlock>
        </AboutColumn>
    );
}

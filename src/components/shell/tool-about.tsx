import { ArrowRight01Icon } from '@hugeicons/core-free-icons';
import { useNavigate } from '@tanstack/react-router';

import { TOOLKIT } from '@/components/app-pages/home-data';
import { SOCIAL_DESIGN_TOOLS } from '@/components/page-types/social-design-tools';
import {
    AboutBlock,
    AboutColumn,
    AboutFacts,
    AboutFaq,
    AboutLead,
    AboutSteps,
} from '@/components/ui/about-section';
import { HomeSection, HomeSectionTitle, ToolCard, ToolSection } from '@/components/ui/launcher';
import { GuideStep } from '@/components/ui/overlays';
import { ToolArt } from '@/components/ui/tool-art';
import { findTool, isAiTool, toolDescription, type ToolHit } from '@/lib/catalog';
import { toolAboutFor } from '@/lib/tool-about';
import { toolArt } from '@/lib/tool-art';

const SHOWN = 8;

export function ToolAbout({ hit }: { hit: ToolHit }) {
    const navigate = useNavigate();
    const about = toolAboutFor(hit.tool.id);
    if (!about) return null;
    const steps = SOCIAL_DESIGN_TOOLS[hit.tool.id]?.guide.steps ?? [];
    const related = hit.section.tools
        .filter((tool) => tool.id !== hit.tool.id)
        .map((tool) => findTool(tool.id))
        .filter((one): one is ToolHit => Boolean(one))
        .slice(0, SHOWN);
    const popular = TOOLKIT.map((item) => findTool(item.tool))
        .filter((one): one is ToolHit => Boolean(one) && one?.tool.id !== hit.tool.id)
        .slice(0, SHOWN);
    const open = (id: string) => void navigate({ to: '/tools/$toolId', params: { toolId: id } });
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
                <HomeSection title={<HomeSectionTitle>{about.title}</HomeSectionTitle>} />
                <AboutLead>{about.lead}</AboutLead>
                <AboutFacts facts={about.facts} />
                {steps.length ? (
                    <AboutSteps>
                        {steps.map((step, index) => (
                            <GuideStep key={step} number={index + 1}>
                                {step}
                            </GuideStep>
                        ))}
                    </AboutSteps>
                ) : null}
            </AboutBlock>
            <AboutBlock>
                <HomeSection title={<HomeSectionTitle>Questions</HomeSectionTitle>} />
                <AboutFaq items={about.faq} />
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

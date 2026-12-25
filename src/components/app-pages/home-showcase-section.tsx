import { useNavigate } from '@tanstack/react-router';

import { EXPLORE_GROUPS, GROUP_DETAILS, catalogGroup } from '@/components/app-pages/home-data';
import { HomeShowcaseRow } from '@/components/app-pages/home-showcase-row';
import { AboutBlock, AboutLead } from '@/components/ui/about-section';
import { HomeSection, HomeSectionTitle } from '@/components/ui/launcher';
import { ArrowRight01Icon } from '@/lib/arrow-icons';
import { t } from '@/lib/language';

export function HomeShowcaseSection({
    phone,
    large,
    onTool,
}: {
    phone: boolean;
    large: boolean;
    onTool: (toolId: string) => void;
}) {
    const navigate = useNavigate();
    return EXPLORE_GROUPS.map((id) => {
        const group = catalogGroup(id);
        return (
            <AboutBlock key={id}>
                <HomeSection
                    title={<HomeSectionTitle size="large">{t(group.label)}</HomeSectionTitle>}
                    aside={`All ${group.count} tools`}
                    icon={ArrowRight01Icon}
                    onAside={() =>
                        void navigate({ to: '/browse/$groupId', params: { groupId: id } })
                    }
                />
                <AboutLead>{GROUP_DETAILS[id]}</AboutLead>
                <HomeShowcaseRow groupId={id} phone={phone} large={large} onTool={onTool} />
            </AboutBlock>
        );
    });
}

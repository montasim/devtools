import { COMMON_TASKS } from '@/components/app-pages/home-data';
import { ChipRow } from '@/components/ui/design';
import { HomeSection, HomeSectionTitle, SuggestionChip } from '@/components/ui/launcher';
import { toolLook } from '@/lib/tool-look';
import { t } from '@/lib/language';

export function HomeTasksSection({ onTool }: { onTool: (toolId: string) => void }) {
    return (
        <>
            <HomeSection title={<HomeSectionTitle>{t('Common tasks')}</HomeSectionTitle>} />
            <ChipRow align="buttons">
                {COMMON_TASKS.map((hit) => (
                    <SuggestionChip
                        key={hit.tool.id}
                        {...toolLook(hit.tool, hit.group.id, hit.section.name)}
                        onClick={() => onTool(hit.tool.id)}
                    >
                        {t(hit.tool.name)}
                    </SuggestionChip>
                ))}
            </ChipRow>
        </>
    );
}

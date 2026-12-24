import { COMMON_TASKS } from '@/components/app-pages/home-data';
import { ChipRow } from '@/components/ui/design';
import { HomeSection, HomeSectionTitle, SuggestionChip } from '@/components/ui/launcher';
import { toolLook } from '@/lib/tool-look';

export function HomeTasksSection({ onTool }: { onTool: (toolId: string) => void }) {
    return (
        <>
            <HomeSection title={<HomeSectionTitle>Common tasks</HomeSectionTitle>} />
            <ChipRow align="buttons">
                {COMMON_TASKS.map((hit) => (
                    <SuggestionChip
                        key={hit.tool.id}
                        {...toolLook(hit.tool, hit.group.id, hit.section.name)}
                        onClick={() => onTool(hit.tool.id)}
                    >
                        {hit.tool.name}
                    </SuggestionChip>
                ))}
            </ChipRow>
        </>
    );
}

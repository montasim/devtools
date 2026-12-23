import { showcaseHits } from '@/components/app-pages/home-data';
import { RecentCardLoading, RecentRow, ToolCard } from '@/components/ui/launcher';
import { ToolArt } from '@/components/ui/tool-art';
import { useNearView } from '@/hooks/use-near-view';
import { isAiTool, toolDescription } from '@/lib/catalog';
import { toolArt } from '@/lib/tool-art';

export function HomeShowcaseRow({
    groupId,
    phone,
    large,
    onTool,
}: {
    groupId: string;
    phone: boolean;
    large: boolean;
    onTool: (toolId: string) => void;
}) {
    const [ref, near] = useNearView<HTMLDivElement>();
    const hits = showcaseHits(groupId).slice(0, large ? 5 : 4);
    return (
        <RecentRow ref={ref} layout={phone ? 'scroll' : large ? 'five' : 'grid'}>
            {hits.map((hit) =>
                near ? (
                    <ToolCard
                        key={hit.tool.id}
                        art={<ToolArt recipe={toolArt(hit.tool, hit.group.id, hit.section.name)} />}
                        title={hit.tool.name}
                        detail={toolDescription(hit.tool.id)}
                        ai={isAiTool(hit.tool.id)}
                        onClick={() => onTool(hit.tool.id)}
                    />
                ) : (
                    <RecentCardLoading key={hit.tool.id} />
                ),
            )}
        </RecentRow>
    );
}

import { CodeBlock } from '@/components/ui/code';
import { Notice } from '@/components/ui/state';
import { Thumb, ThumbGrid } from '@/components/ui/workspace';
import { useBatchPlan } from '@/hooks/use-batch-plan';
import type { BatchPlan } from '@/lib/batch-look';

export function BatchThumbs({
    columns,
    selected,
    onSelect,
    list,
    plan,
}: {
    list?: boolean;
    columns: number;
    selected: number[];
    onSelect: (index: number) => void;
    plan?: BatchPlan;
}) {
    const livePlan = useBatchPlan();
    const shownPlan = plan ?? livePlan;
    if (shownPlan.note)
        return (
            <Notice
                tone="warning"
                title={shownPlan.note}
                detail="Clear the filter to see every file"
            />
        );
    return (
        <>
            {shownPlan.count ? (
                <ThumbGrid
                    columns={shownPlan.columns ?? columns}
                    spacing={shownPlan.gap}
                    background={shownPlan.background}
                >
                    {shownPlan.captions.slice(0, shownPlan.count).map((caption, index) => (
                        <Thumb
                            key={index}
                            index={shownPlan.same ? 0 : index}
                            caption={caption}
                            look={shownPlan.thumb}
                            row={list}
                            selected={selected.includes(index)}
                            onSelect={() => onSelect(index)}
                        />
                    ))}
                </ThumbGrid>
            ) : null}
            {shownPlan.code ? <CodeBlock lines={shownPlan.code} wrap boxed /> : null}
        </>
    );
}

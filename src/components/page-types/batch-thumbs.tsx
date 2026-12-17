import { CodeBlock } from '@/components/ui/code';
import { Notice } from '@/components/ui/state';
import { Thumb, ThumbGrid } from '@/components/ui/workspace';
import { useBatchPlan } from '@/hooks/use-batch-plan';

export function BatchThumbs({
    columns,
    selected,
    onSelect,
    list,
}: {
    list?: boolean;
    columns: number;
    selected: number[];
    onSelect: (index: number) => void;
}) {
    const plan = useBatchPlan();
    if (plan.note)
        return (
            <Notice tone="warning" title={plan.note} detail="Clear the filter to see every file" />
        );
    return (
        <>
            {plan.count ? (
                <ThumbGrid
                    columns={plan.columns ?? columns}
                    spacing={plan.gap}
                    background={plan.background}
                >
                    {plan.captions.slice(0, plan.count).map((caption, index) => (
                        <Thumb
                            key={index}
                            index={plan.same ? 0 : index}
                            caption={caption}
                            look={plan.thumb}
                            row={list}
                            selected={selected.includes(index)}
                            onSelect={() => onSelect(index)}
                        />
                    ))}
                </ThumbGrid>
            ) : null}
            {plan.code ? <CodeBlock lines={plan.code} wrap boxed /> : null}
        </>
    );
}

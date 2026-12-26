import { cva, type VariantProps } from 'class-variance-authority';
import type { ReactNode } from 'react';

import { ToolArt } from '@/components/ui/tool-art';
import { useTouchText } from '@/hooks/use-phone';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { findTool } from '@/lib/catalog';
import { ART_HUES, groupArt, toolArt, type ArtRecipe } from '@/lib/tool-art';

const resultEmptyVariants = cva(
    'flex h-full min-h-fit flex-1 flex-col items-center justify-center gap-4 p-6 text-center motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-300',
    {
        variants: {
            tone: {
                card: 'bg-card',
                canvas: 'min-w-0 overflow-hidden bg-canvas',
            },
        },
        defaultVariants: { tone: 'card' },
    },
);

function useToolRecipe() {
    const identity = useToolIdentity();
    const hit = identity ? findTool(identity.id) : undefined;
    return hit ? toolArt(hit.tool, hit.group.id, hit.section.name) : groupArt('', ART_HUES.green);
}

function ResultEmpty({
    title = 'Your result will appear here',
    hint,
    tone,
    art,
    action,
}: VariantProps<typeof resultEmptyVariants> & {
    title?: string;
    hint?: string;
    art?: ArtRecipe;
    action?: ReactNode;
}) {
    const recipe = useToolRecipe();
    const worded = useTouchText();
    return (
        <div role="status" data-slot="result-empty" className={resultEmptyVariants({ tone })}>
            <ToolArt recipe={art ?? recipe} size="compact" play />
            <span className="grid max-w-[300px] gap-1">
                <span className="text-sm font-medium text-foreground">{worded(title)}</span>
                {hint ? (
                    <span className="text-[13px] leading-normal text-muted-foreground">
                        {worded(hint)}
                    </span>
                ) : null}
            </span>
            {action}
        </div>
    );
}

export { ResultEmpty };

import { cva, type VariantProps } from 'class-variance-authority';

import { LinesSkeleton } from '@/components/ui/skeleton';
import { ToolArt } from '@/components/ui/tool-art';
import { useHydrated } from '@/hooks/use-hydrated';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { findTool } from '@/lib/catalog';
import { ART_HUES, groupArt, toolArt } from '@/lib/tool-art';

const resultEmptyVariants = cva(
    'flex min-h-full flex-1 flex-col items-center justify-center gap-4 p-6 text-center motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-300',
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
}: VariantProps<typeof resultEmptyVariants> & { title?: string; hint?: string }) {
    const recipe = useToolRecipe();
    const hydrated = useHydrated();
    if (!hydrated) return <LinesSkeleton />;
    return (
        <div role="status" data-slot="result-empty" className={resultEmptyVariants({ tone })}>
            <ToolArt recipe={recipe} size="compact" play />
            <span className="grid max-w-[300px] gap-1">
                <span className="text-sm font-medium text-foreground">{title}</span>
                {hint ? (
                    <span className="text-[13px] leading-normal text-muted-foreground">{hint}</span>
                ) : null}
            </span>
        </div>
    );
}

export { ResultEmpty };

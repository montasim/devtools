import { cva, type VariantProps } from 'class-variance-authority';
import type { CSSProperties, ReactNode } from 'react';

const artStageVariants = cva(
    "relative isolate grid place-items-center [--art-edge:color-mix(in_oklab,var(--h)_22%,var(--border))] [--art-ink:color-mix(in_oklab,var(--h)_70%,var(--foreground))] [--art-line:color-mix(in_oklab,var(--h)_28%,light-dark(#d6dde5,#3b4842))] [--art-mute:light-dark(#e9eef3,#27312c)] [--art-sheet:light-dark(#ffffff,#1b2420)] [--art-soft:color-mix(in_oklab,var(--h)_16%,var(--card))] before:absolute before:inset-0 before:-z-1 before:bg-[radial-gradient(color-mix(in_oklab,var(--h)_30%,transparent)_0.8px,transparent_0.8px)] before:[mask-image:radial-gradient(70%_80%_at_50%_45%,#000,transparent)] before:bg-size-[12px_12px] before:content-['']",
    {
        variants: {
            size: { default: 'h-[124px]', compact: 'h-[96px]', hero: 'h-[210px]' },
            surface: {
                card: 'overflow-hidden rounded-[10px] bg-[image:radial-gradient(120%_90%_at_50%_0%,color-mix(in_oklab,var(--h)_16%,var(--card)),color-mix(in_oklab,var(--h)_5%,var(--card))_70%)]',
                bare: 'w-full',
            },
            span: { fixed: '', fill: 'min-w-0 flex-1' },
        },
        defaultVariants: { size: 'default', surface: 'card', span: 'fixed' },
    },
);

export type StageProps = VariantProps<typeof artStageVariants>;

function ArtStage({
    hue,
    size,
    span,
    surface,
    play,
    children,
}: { hue: string; play?: boolean; children: ReactNode } & StageProps) {
    return (
        <span
            aria-hidden="true"
            data-art-play={play || undefined}
            style={{ '--h': hue } as CSSProperties}
            data-slot="art"
            className={artStageVariants({ size, span, surface })}
        >
            {children}
        </span>
    );
}

export { ArtStage };

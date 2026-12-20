import { cva, type VariantProps } from 'class-variance-authority';
import type { ReactNode } from 'react';

import { useToolValues } from '@/hooks/use-tool-values';
import { socialFrame, socialLook } from '@/lib/social-look';

type Children = { children: ReactNode };

const artboardVariants = cva(
    'relative flex aspect-square flex-col items-center justify-center gap-2.5 overflow-hidden bg-[#534ab7] px-6 text-center text-white transition-[background,color,border-radius,box-shadow] duration-200 shadow-[0_4px_18px_rgb(0_0_0/0.2)]',
    {
        variants: { size: { desktop: 'w-[430px]', tablet: 'w-[380px]', phone: 'w-[280px]' } },
        defaultVariants: { size: 'desktop' },
    },
);

function Artboard({
    size,
    ratio,
    children,
}: VariantProps<typeof artboardVariants> & Children & { ratio?: string }) {
    const ctx = useToolValues();
    const look = ctx ? socialLook(ctx.fields, ctx.values) : {};
    const frame = ctx ? socialFrame(ctx.fields, ctx.values) : { dim: 0 };
    return (
        <div
            role="img"
            aria-label="Design preview"
            className={artboardVariants({ size })}
            style={{ ...look, fontSize: look.fontSize ?? 38, aspectRatio: ratio }}
        >
            {frame.photo ? (
                <div
                    aria-hidden
                    className="absolute aspect-[3/4] transition-transform duration-200"
                    style={frame.photo}
                >
                    <div className="absolute top-[42%] left-[10%] h-[58%] w-[80%] rounded-t-full bg-[#444441]" />
                    <div className="absolute top-[4%] left-[28%] h-[42%] w-[44%] rounded-full bg-[#d6a27a]" />
                </div>
            ) : null}
            {frame.dim ? (
                <div
                    aria-hidden
                    className="absolute inset-0 bg-black transition-opacity duration-200"
                    style={{ opacity: frame.dim }}
                />
            ) : null}
            {children}
            {frame.safe ? (
                <div
                    aria-hidden
                    className="pointer-events-none absolute inset-[8%] border border-dashed border-white/70"
                />
            ) : null}
            {frame.badge ? (
                <span className="absolute top-[6%] right-[6%] rounded-md bg-[#e11d48] px-2 py-0.5 text-[0.34em] font-bold text-white">
                    {frame.badge}
                </span>
            ) : null}
        </div>
    );
}

const artboardHeadingVariants = cva(
    'relative px-1.5 font-bold outline-[1.5px] outline-offset-[6px] outline-[#85b7eb] outline-dashed',
    {
        variants: { size: { lg: 'text-[1em]', sm: 'text-[0.74em]' } },
        defaultVariants: { size: 'lg' },
    },
);

function ArtboardHeading({
    size,
    children,
}: VariantProps<typeof artboardHeadingVariants> & Children) {
    return <span className={artboardHeadingVariants({ size })}>{children}</span>;
}

function ArtboardText({ children }: Children) {
    return <span className="relative text-[0.42em] opacity-85">{children}</span>;
}

function PostList({ children }: Children) {
    return (
        <div className="grid min-h-0 flex-1 content-start gap-2.5 overflow-auto bg-canvas p-5">
            {children}
        </div>
    );
}

function PostCard({
    author,
    count,
    limit,
    position,
    children,
}: { author: string; count: number; limit: number; position: string } & Children) {
    return (
        <article className="grid gap-1.5 rounded-xl border border-border bg-card px-3 py-2.5">
            <header className="flex items-center gap-2">
                <span aria-hidden className="size-[26px] rounded-full bg-primary" />
                <b className="font-semibold">{author}</b>
                <span className="ml-auto text-2xs text-muted-foreground">
                    {count} / {limit}
                </span>
            </header>
            <span className="whitespace-pre-line">
                {children} <span className="text-muted-foreground">{position}</span>
            </span>
        </article>
    );
}

export { Artboard, ArtboardHeading, ArtboardText, PostCard, PostList };

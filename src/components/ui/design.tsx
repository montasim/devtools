import type { DesignLook } from '@/lib/design-look';
import { cva, type VariantProps } from 'class-variance-authority';
import type { ReactNode } from 'react';

import { useZoomScale } from '@/hooks/use-zoom';
import { cn } from '@/lib/utils';

type Children = { children: ReactNode };

const swatchVariants = cva('inline-block flex-none', {
    variants: {
        size: { sm: 'size-3.5 rounded-[3px]', md: 'size-5 rounded-[5px]' },
        outlined: { true: 'border border-border-strong' },
    },
    defaultVariants: { size: 'sm' },
});

function Swatch({
    color,
    size,
    outlined,
}: { color: string } & VariantProps<typeof swatchVariants>) {
    return (
        <span
            aria-hidden
            className={swatchVariants({ size, outlined })}
            style={{ background: color }}
        />
    );
}

function ColorField({
    label,
    color,
    name,
    outlined,
    onChange,
}: {
    label: string;
    color: string;
    name?: string;
    outlined?: boolean;
    onChange?: (color: string) => void;
}) {
    if (onChange)
        return (
            <label className="relative inline-flex flex-none cursor-pointer [&>[role=textbox]]:font-mono [&>[role=textbox]]:text-xs">
                <ColorField label={label} color={color} name={name} outlined={outlined} />
                <input
                    type="color"
                    aria-label={label}
                    value={color}
                    onChange={(event) => onChange(event.target.value)}
                    className="absolute inset-0 size-full cursor-pointer opacity-0"
                />
            </label>
        );
    return (
        <span
            role="textbox"
            aria-label={label}
            className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-border-strong bg-card px-2 text-sm text-foreground"
        >
            <Swatch color={color} outlined={outlined} />
            {name ?? color}
        </span>
    );
}

function ColorValue({ color, children }: { color: string } & Children) {
    return (
        <span className="flex items-center gap-1.5">
            <Swatch color={color} size="md" />
            <span className="font-mono text-xs">{children}</span>
        </span>
    );
}

const shadowSampleVariants = cva('rounded-[14px] bg-card', {
    variants: { size: { md: 'h-[130px] w-[200px]', sm: 'h-[100px] w-[150px]' } },
    defaultVariants: { size: 'md' },
});

function ShadowSample({
    shadow,
    size,
}: { shadow: string } & VariantProps<typeof shadowSampleVariants>) {
    return (
        <div
            role="img"
            aria-label="Shadow preview"
            className={shadowSampleVariants({ size })}
            style={{ boxShadow: shadow }}
        />
    );
}

const contrastSampleVariants = cva(
    'rounded-xl px-[26px] py-[22px] shadow-[0_1px_3px_rgb(0_0_0/0.1)]',
    {
        variants: { size: { md: 'w-[440px]', sm: 'w-[300px]' } },
        defaultVariants: { size: 'md' },
    },
);

function ContrastSample({
    text,
    background,
    size,
}: { text: string; background: string } & VariantProps<typeof contrastSampleVariants>) {
    return (
        <div className={contrastSampleVariants({ size })} style={{ color: text, background }}>
            <div className="text-[24px] font-semibold">Large heading</div>
            <div className="text-base">Body text at 16 px reads like this.</div>
        </div>
    );
}

const chipRowVariants = cva('flex flex-wrap', {
    variants: { align: { center: 'justify-center gap-2.5', start: 'gap-1.5' } },
    defaultVariants: { align: 'center' },
});

function ChipRow({ align, children }: VariantProps<typeof chipRowVariants> & Children) {
    return <div className={chipRowVariants({ align })}>{children}</div>;
}

function DiagramCanvas({
    theme,
    vertical,
    children,
}: { theme?: 'light' | 'dark'; vertical?: boolean } & Children) {
    const scale = useZoomScale();
    return (
        <div
            className={cn(
                theme === 'dark' && 'scheme-dark',
                theme === 'light' && 'scheme-light',
                'flex min-h-0 flex-1 overflow-hidden bg-canvas bg-[radial-gradient(var(--border-strong)_1px,transparent_1px)] bg-size-[16px_16px] p-5',
            )}
        >
            <div
                className={cn(
                    'flex flex-1 content-stretch items-center justify-center gap-2.5 transition-[scale] duration-200',
                    vertical ? 'flex-col' : 'flex-wrap',
                )}
                style={{ scale: scale === 1 ? undefined : String(scale) }}
            >
                {children}
            </div>
        </div>
    );
}

const nodeVariants = cva(
    'rounded-lg border-[1.5px] bg-card px-3 py-2 font-semibold whitespace-nowrap text-foreground',
    {
        variants: {
            tone: {
                step: 'border-[#378add]',
                decision: 'border-[#ef9f27]',
                error: 'border-[#e24b4a]',
            },
        },
        defaultVariants: { tone: 'step' },
    },
);

function DiagramNode({ tone, children }: VariantProps<typeof nodeVariants> & Children) {
    return <span className={nodeVariants({ tone })}>{children}</span>;
}

function DiagramArrow({ vertical }: { vertical?: boolean }) {
    return (
        <span aria-hidden className="text-muted-foreground">
            {vertical ? '↓' : '→'}
        </span>
    );
}

function DiagramBranch({ vertical, children }: { vertical?: boolean } & Children) {
    return <span className={cn('grid gap-2.5', vertical && 'grid-flow-col')}>{children}</span>;
}

function TypeSample({
    heading,
    body,
    headingFont,
    bodyFont,
    headingSize,
    bodySize,
    color = '#0f172a',
    background = '#ffffff',
}: {
    heading?: string;
    body: string;
    headingFont?: string;
    bodyFont: string;
    headingSize?: number;
    bodySize: number;
    color?: string;
    background?: string;
}) {
    return (
        <div
            className="grid max-w-[560px] gap-3 rounded-xl px-[26px] py-[22px] shadow-[0_1px_3px_rgb(0_0_0/0.1)]"
            style={{ color, background }}
        >
            {heading ? (
                <div
                    className="leading-tight font-semibold"
                    style={{ fontFamily: headingFont, fontSize: headingSize }}
                >
                    {heading}
                </div>
            ) : null}
            <div className="leading-normal" style={{ fontFamily: bodyFont, fontSize: bodySize }}>
                {body}
            </div>
        </div>
    );
}

const svgStageVariants = cva(
    'grid size-[260px] place-items-center rounded-xl border border-border p-6',
    {
        variants: {
            background: {
                Checker:
                    'bg-white bg-[conic-gradient(#e5e7eb_25%,transparent_0_50%,#e5e7eb_0_75%,transparent_0)] bg-size-[16px_16px]',
                Light: 'bg-white',
                Dark: 'bg-[#0f172a]',
            },
        },
        defaultVariants: { background: 'Checker' },
    },
);

function SvgStage({ svg, background }: { svg: string } & VariantProps<typeof svgStageVariants>) {
    return (
        <div className={svgStageVariants({ background })}>
            <img
                alt="SVG preview"
                className="max-h-full max-w-full"
                src={`data:image/svg+xml,${encodeURIComponent(svg)}`}
            />
        </div>
    );
}

function DesignPreview({ look }: { look: DesignLook }) {
    const box = (
        <div role="img" aria-label="Design preview" style={look.box}>
            {look.text}
            {look.swatches?.map((color, index) => (
                <span key={index} className="flex-1" style={{ background: color }} />
            ))}
            {look.bars?.map((width) => (
                <span
                    key={width}
                    className="flex items-center gap-2.5 font-mono text-xs text-muted-foreground"
                >
                    <span className="h-3 rounded-sm bg-primary" style={{ width }} />
                    {width}px
                </span>
            ))}
            {look.lines?.map((line, index) => (
                <div key={index} className="leading-snug" style={{ fontSize: line.size }}>
                    {line.text}
                </div>
            ))}
        </div>
    );
    return look.frame ? <div style={look.frame}>{box}</div> : box;
}

export {
    DesignPreview,
    ChipRow,
    ColorField,
    ColorValue,
    ContrastSample,
    DiagramArrow,
    DiagramBranch,
    DiagramCanvas,
    DiagramNode,
    ShadowSample,
    SvgStage,
    TypeSample,
};

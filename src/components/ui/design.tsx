import type { DesignLook } from '@/lib/design-look';
import { cva, type VariantProps } from 'class-variance-authority';
import type { ReactNode } from 'react';

import { useFit } from '@/hooks/use-fit';
import { useZoom } from '@/hooks/use-zoom';
import { cn } from '@/lib/utils';
import { t } from '@/lib/language';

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
                    aria-label={t(label)}
                    value={color}
                    onChange={(event) => onChange(event.target.value)}
                    className="absolute inset-0 size-full cursor-pointer opacity-0"
                />
            </label>
        );
    return (
        <span
            role="textbox"
            aria-label={t(label)}
            className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-border-strong bg-card px-2 text-sm text-foreground phone:h-9"
        >
            <Swatch color={color} outlined={outlined} />
            {name ?? <bdi dir="ltr">{color}</bdi>}
        </span>
    );
}

function ColorValue({ color, children }: { color: string } & Children) {
    return (
        <span className="flex items-center gap-1.5">
            <Swatch color={color} size="md" />
            <span className="font-mono text-xs">{t(children)}</span>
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
            aria-label={t('Shadow preview')}
            className={shadowSampleVariants({ size })}
            style={{ boxShadow: shadow }}
        />
    );
}

const contrastSampleVariants = cva(
    'rounded-xl px-[26px] py-[22px] font-output shadow-[0_1px_3px_rgb(0_0_0/0.1)]',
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
            <div className="text-[24px] font-semibold">{t('Large heading')}</div>
            <div className="text-base">{t('Body text at 16 px reads like this.')}</div>
        </div>
    );
}

const chipRowVariants = cva('flex flex-wrap', {
    variants: { align: { center: 'justify-center gap-2.5', start: 'gap-1.5', buttons: 'gap-2' } },
    defaultVariants: { align: 'center' },
});

function ChipRow({ align, children }: VariantProps<typeof chipRowVariants> & Children) {
    return <div className={chipRowVariants({ align })}>{t(children)}</div>;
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
            className="grid max-w-[560px] gap-3 rounded-xl px-[26px] py-[22px] font-output shadow-[0_1px_3px_rgb(0_0_0/0.1)]"
            style={{ color, background }}
        >
            {heading ? (
                <div
                    className="leading-tight font-semibold"
                    style={{ fontFamily: headingFont, fontSize: headingSize }}
                >
                    {t(heading)}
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

const withNamespace = (svg: string) =>
    /<svg[^>]*\sxmlns=/.test(svg)
        ? svg
        : svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');

console.assert(
    withNamespace('<svg viewBox="0 0 1 1"/>').includes('xmlns=') &&
        withNamespace('<svg xmlns="x"/>') === '<svg xmlns="x"/>',
    'a pasted SVG without a namespace is still drawn',
);

function SvgStage({ svg, background }: { svg: string } & VariantProps<typeof svgStageVariants>) {
    return (
        <div className={svgStageVariants({ background })}>
            <img
                alt={t('SVG preview')}
                className="max-h-full max-w-full"
                src={`data:image/svg+xml,${encodeURIComponent(withNamespace(svg))}`}
            />
        </div>
    );
}

function DiagramStage({
    svg,
    width,
    height,
    dark,
    onFit,
}: {
    svg: string;
    width: number;
    height: number;
    dark?: boolean;
    onFit?: (percent: number) => void;
}) {
    const zoom = useZoom()?.zoom ?? 'fit';
    const { holder, fit } = useFit(width, height, onFit);
    const scale = zoom === 'fit' ? fit : zoom / 100;
    return (
        <div
            ref={holder}
            className={cn(
                'grid size-full min-h-0 p-5',
                zoom === 'fit' ? 'overflow-hidden' : 'overflow-auto',
                dark ? 'bg-[#1f2020]' : 'bg-white',
            )}
        >
            <img
                alt={t('Diagram')}
                className={cn('m-auto max-w-none', scale === undefined && 'invisible')}
                style={{ width: width * (scale ?? 0), height: height * (scale ?? 0) }}
                src={`data:image/svg+xml,${encodeURIComponent(svg)}`}
            />
        </div>
    );
}

function DesignPreview({ look }: { look: DesignLook }) {
    const box = (
        <div role="img" aria-label={t('Design preview')} className="font-output" style={look.box}>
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
                    {width}
                    {t('px')}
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
    DiagramStage,
    DesignPreview,
    ChipRow,
    ColorField,
    ColorValue,
    ContrastSample,
    ShadowSample,
    SvgStage,
    TypeSample,
};

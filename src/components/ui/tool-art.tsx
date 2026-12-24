import {
    Attachment01Icon,
    BodyWeightIcon,
    BrainIcon,
    Calendar03Icon,
    Camera01Icon,
    Car01Icon,
    ChartUpIcon,
    Clock01Icon,
    CropIcon,
    Delete02Icon,
    EyeIcon,
    FireIcon,
    FlashIcon,
    GitBranchIcon,
    GitCommitIcon,
    GlobeIcon,
    HighlighterIcon,
    InformationCircleIcon,
    Link01Icon,
    Mail01Icon,
    Mic01Icon,
    PackageIcon,
    PencilEdit01Icon,
    Presentation01Icon,
    RssIcon,
    RulerIcon,
    ShoppingCart01Icon,
    TextFontIcon,
    ThermometerIcon,
    TranslateIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { cva, type VariantProps } from 'class-variance-authority';
import { useId, type CSSProperties, type ReactNode } from 'react';

import {
    ConvertArt,
    BatchArt,
    PagesArt,
    TilesArt,
    VideoArt,
    WaveArt,
    WindowArt,
} from '@/components/ui/art-media';
import {
    CalcArt,
    ClockArt,
    FolderArt,
    NetArt,
    QrArt,
    RandomArt,
    SecureArt,
    SocialArt,
    SwatchArt,
} from '@/components/ui/art-misc';
import { EmailArt } from '@/components/ui/art-email';
import { CodeArt, DocArt, TableArt, TextArt } from '@/components/ui/art-docs';
import { STAGE } from '@/components/ui/art-parts';
import { PhotoArt } from '@/components/ui/art-photo';
import type { ArtRecipe } from '@/lib/tool-art';

const ICONS: Record<string, IconSvgElement> = {
    attach: Attachment01Icon,
    brain: BrainIcon,
    browser: GlobeIcon,
    branch: GitBranchIcon,
    calendar: Calendar03Icon,
    camera: Camera01Icon,
    car: Car01Icon,
    cart: ShoppingCart01Icon,
    chart: ChartUpIcon,
    clock: Clock01Icon,
    commit: GitCommitIcon,
    crop: CropIcon,
    delete: Delete02Icon,
    edit: PencilEdit01Icon,
    eye: EyeIcon,
    fire: FireIcon,
    flash: FlashIcon,
    highlighter: HighlighterIcon,
    info: InformationCircleIcon,
    link: Link01Icon,
    mail: Mail01Icon,
    mic: Mic01Icon,
    package: PackageIcon,
    present: Presentation01Icon,
    rss: RssIcon,
    ruler: RulerIcon,
    text: TextFontIcon,
    thermo: ThermometerIcon,
    translate: TranslateIcon,
    weight: BodyWeightIcon,
};

function Scene({ recipe, uid }: { recipe: ArtRecipe; uid: string }) {
    const { fx, a, b } = recipe;
    switch (recipe.scene) {
        case 'photo':
            return <PhotoArt uid={uid} fx={fx} a={a} />;
        case 'window':
            return <WindowArt uid={uid} fx={fx} />;
        case 'convert':
            return <ConvertArt uid={uid} fx={fx} a={a} b={b} />;
        case 'batch':
            return <BatchArt uid={uid} fx={fx} a={a} />;
        case 'tiles':
            return <TilesArt uid={uid} fx={fx} a={a} />;
        case 'pages':
            return <PagesArt fx={fx} a={a} />;
        case 'doc':
            return <DocArt fx={fx} a={a} />;
        case 'code':
            return <CodeArt fx={fx} a={a} />;
        case 'text':
            return <TextArt fx={fx} a={a} />;
        case 'table':
            return <TableArt fx={fx} a={a} />;
        case 'calc':
            return <CalcArt fx={fx} a={a} />;
        case 'clock':
            return <ClockArt fx={fx} a={a} />;
        case 'swatch':
            return <SwatchArt uid={uid} fx={fx} a={a} />;
        case 'secure':
            return <SecureArt fx={fx} a={a} />;
        case 'wave':
            return <WaveArt fx={fx} />;
        case 'video':
            return <VideoArt uid={uid} fx={fx} />;
        case 'net':
            return <NetArt fx={fx} a={a} />;
        case 'email':
            return <EmailArt fx={fx} />;
        case 'qr':
            return <QrArt uid={uid} fx={fx} a={a} />;
        case 'social':
            return <SocialArt uid={uid} fx={fx} a={a} />;
        case 'folder':
            return <FolderArt fx={fx} a={a} />;
        case 'random':
            return <RandomArt fx={fx} a={a} />;
    }
}

const artStageVariants = cva(
    "relative isolate grid place-items-center overflow-hidden rounded-[10px] bg-[image:radial-gradient(120%_90%_at_50%_0%,color-mix(in_oklab,var(--h)_16%,var(--card)),color-mix(in_oklab,var(--h)_5%,var(--card))_70%)] [--art-edge:color-mix(in_oklab,var(--h)_22%,var(--border))] [--art-ink:color-mix(in_oklab,var(--h)_70%,var(--foreground))] [--art-line:color-mix(in_oklab,var(--h)_28%,light-dark(#d6dde5,#3b4842))] [--art-mute:light-dark(#e9eef3,#27312c)] [--art-sheet:light-dark(#ffffff,#1b2420)] [--art-soft:color-mix(in_oklab,var(--h)_16%,var(--card))] before:absolute before:inset-0 before:-z-1 before:bg-[radial-gradient(color-mix(in_oklab,var(--h)_30%,transparent)_0.8px,transparent_0.8px)] before:[mask-image:radial-gradient(70%_80%_at_50%_45%,#000,transparent)] before:bg-size-[12px_12px] before:content-['']",
    {
        variants: {
            size: { default: 'h-[124px]', compact: 'h-[96px]' },
            span: { fixed: '', fill: 'min-w-0 flex-1' },
        },
        defaultVariants: { size: 'default', span: 'fixed' },
    },
);

const artSvgVariants = cva(
    'overflow-visible motion-safe:transition-transform motion-safe:duration-300 motion-safe:ease-out motion-safe:group-hover:-translate-y-0.5 motion-safe:group-hover:scale-[1.035]',
    {
        variants: { size: { default: '', compact: 'h-auto w-[150px]' } },
        defaultVariants: { size: 'default' },
    },
);

type StageProps = VariantProps<typeof artStageVariants>;

function ArtStage({
    hue,
    size,
    span,
    play,
    children,
}: { hue: string; play?: boolean; children: ReactNode } & StageProps) {
    return (
        <span
            aria-hidden="true"
            data-art-play={play || undefined}
            style={{ '--h': hue } as CSSProperties}
            data-slot="art"
            className={artStageVariants({ size, span })}
        >
            {children}
        </span>
    );
}

function ToolArtScene({ recipe, uid }: { recipe: ArtRecipe; uid: string }) {
    return <Scene recipe={recipe} uid={uid} />;
}

function ToolArt({ recipe, size, span, play }: { recipe: ArtRecipe; play?: boolean } & StageProps) {
    const uid = `art${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
    const icon = ICONS[recipe.icon];
    return (
        <ArtStage hue={recipe.hue} size={size} span={span} play={play}>
            <svg
                viewBox={`0 0 ${STAGE.w} ${STAGE.h}`}
                width={STAGE.w}
                height={STAGE.h}
                className={artSvgVariants({ size })}
            >
                <ToolArtScene recipe={recipe} uid={uid} />
            </svg>
            {icon ? (
                <span className="absolute right-2.5 bottom-2.5 grid size-7 place-items-center rounded-full bg-(--art-sheet) text-(--art-ink) shadow-[0_2px_6px_-2px_color-mix(in_oklab,var(--h)_60%,transparent)] ring-1 ring-(--art-edge)">
                    <HugeiconsIcon icon={icon} className="size-4" />
                </span>
            ) : null}
        </ArtStage>
    );
}

export { ArtStage, ToolArt, ToolArtScene };

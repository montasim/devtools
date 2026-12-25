import {
    Airplane01Icon,
    LockIcon,
    Minimize01Icon,
    MoreHorizontalIcon,
    PlayIcon,
    StarIcon,
    Video01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import type { CSSProperties, ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { t } from '@/lib/language';

type Children = { children: ReactNode };

type GameLook = { id: string; name: string; colour: string; accent: string };

const tint = (game: GameLook) => ({ '--c': game.colour, '--a': game.accent }) as CSSProperties;

const initials = (name: string) =>
    name
        .split(' ')
        .map((word) => word[0])
        .join('')
        .slice(0, 2);

const SCENE =
    'bg-[radial-gradient(40%_50%_at_30%_60%,rgb(139_123_255/.35),transparent),linear-gradient(#0a0d26,#141a44)]';
const PLATFORM =
    'absolute h-2.5 rounded-[5px] bg-[linear-gradient(90deg,#3b3f8f,#5b52c9)] shadow-[0_0_12px_rgb(139_123_255/.5)]';

function GameArt({ game, fill = 'cover' }: { game: GameLook; fill?: 'cover' | 'frame' }) {
    const place = fill === 'cover' ? 'absolute inset-0 overflow-hidden' : 'relative flex-1';
    if (game.id === 'air-traffic-control') {
        const runway = 'absolute start-[15%] h-[14%] w-[70%] rounded-[3px]';
        const stripes = {
            background:
                'repeating-linear-gradient(90deg,rgb(255 255 255/.5) 0 6%,transparent 6% 12%) center/100% 2px no-repeat,#33524a',
        };
        return (
            <div
                aria-hidden
                className={cn(
                    place,
                    'bg-[radial-gradient(60%_80%_at_70%_30%,rgb(95_211_161/.25),transparent),linear-gradient(160deg,#254039,#13231f)]',
                )}
            >
                <i className={cn(runway, 'top-[30%] rotate-[-12deg]')} style={stripes} />
                <i className={cn(runway, 'top-[62%] rotate-[18deg]')} style={stripes} />
                <svg
                    viewBox="0 0 300 190"
                    preserveAspectRatio="none"
                    className="absolute inset-0 size-full fill-none stroke-[#5fd3a1] stroke-2 opacity-80 [stroke-dasharray:6_6]"
                >
                    <path d="M-5 160 C 80 120,130 150,190 80 S 270 30,305 25" />
                    <path d="M10 -5 C 70 60,120 40,165 105 S 250 170,305 185" />
                </svg>
                <span className="absolute start-[58%] top-[36%] rotate-[-35deg] text-white drop-shadow-[0_0_6px_#5fd3a1]">
                    <HugeiconsIcon
                        icon={Airplane01Icon}
                        className="absolute inset-0 size-[22px] [&_path]:fill-none [&_path]:stroke-[#5fd3a1] [&_path]:stroke-2 [&_path]:opacity-80 [&_path]:[stroke-dasharray:6_6]"
                    />
                </span>
                <span className="absolute start-[46%] top-[58%] rotate-[40deg] text-white drop-shadow-[0_0_6px_#5fd3a1]">
                    <HugeiconsIcon
                        icon={Airplane01Icon}
                        className="absolute inset-0 size-[22px] [&_path]:fill-none [&_path]:stroke-[#5fd3a1] [&_path]:stroke-2 [&_path]:opacity-80 [&_path]:[stroke-dasharray:6_6]"
                    />
                </span>
            </div>
        );
    }
    if (game.id === 'orbline') {
        return (
            <div
                aria-hidden
                className={cn(
                    place,
                    'bg-[#050b1a] bg-[radial-gradient(50%_60%_at_50%_30%,rgb(56_189_248/.35),transparent)]',
                )}
            >
                <span className="absolute -start-[20%] -end-[20%] bottom-0 h-[55%] origin-bottom transform-[perspective(200px)_rotateX(55deg)] bg-[repeating-linear-gradient(90deg,rgb(56_189_248/.5)_0_1px,transparent_1px_12%),repeating-linear-gradient(0deg,rgb(56_189_248/.35)_0_1px,transparent_1px_14%)]" />
                <span className="absolute start-[44%] top-[42%] aspect-square w-[12%] rounded-full bg-[radial-gradient(circle_at_35%_35%,#fff,#38bdf8_45%,#0369a1)] shadow-[0_0_30px_8px_rgb(56_189_248/.6)]" />
                <span className="absolute start-[30%] top-[30%] size-1 rounded-full bg-white shadow-[0_0_8px_2px_#38bdf8]" />
                <span className="absolute start-[72%] top-[22%] size-1 rounded-full bg-white shadow-[0_0_8px_2px_#38bdf8]" />
            </div>
        );
    }
    if (game.id === 'ludo-mela') {
        return (
            <div
                aria-hidden
                className={cn(
                    place,
                    'grid place-items-center bg-[#3b2a14] bg-[radial-gradient(70%_70%_at_50%_40%,rgb(245_158_11/.35),transparent)]',
                )}
            >
                <span className="relative grid aspect-square w-[52%] rotate-[-8deg] grid-cols-2 gap-[8%] rounded-[12%] bg-[#f6ead2] p-[8%] shadow-[0_12px_30px_rgb(0_0_0/.4)]">
                    {['#e5484d', '#30a46c', '#3e63dd', '#f5d90a'].map((colour) => (
                        <i
                            key={colour}
                            className="rounded-[22%] opacity-90"
                            style={{ background: colour }}
                        />
                    ))}
                    <b className="absolute inset-[40%] rounded-full bg-white shadow-[0_0_0_3px_#3b2a14]" />
                </span>
            </div>
        );
    }
    return (
        <div aria-hidden className={cn(place, 'block', SCENE)}>
            <i className={cn(PLATFORM, 'start-[8%] bottom-[18%] w-[34%]')} />
            <i className={cn(PLATFORM, 'start-[48%] bottom-[38%] w-[22%]')} />
            <i className={cn(PLATFORM, 'start-[72%] bottom-[58%] w-[20%]')} />
            <span className="absolute start-[26%] bottom-[calc(18%+12px)] size-[26px] rounded-full bg-[#c4b8ff] shadow-[0_0_30px_10px_rgb(139_123_255/.7)]" />
        </div>
    );
}

const GAME_ICON_SIZES = {
    sm: 'size-6 rounded-[7px] text-[10px]',
    card: 'absolute bottom-2.5 start-2.5 size-9 rounded-[11px] text-[13px] shadow-[0_8px_24px_rgb(0_0_0/.35),inset_0_1px_0_rgb(255_255_255/.3)]',
    md: 'relative size-14 rounded-2xl text-[19px] shadow-[0_8px_24px_rgb(0_0_0/.35),inset_0_1px_0_rgb(255_255_255/.3)]',
    lg: 'relative size-[84px] rounded-[22px] text-[28px] shadow-[0_8px_24px_rgb(0_0_0/.35),inset_0_1px_0_rgb(255_255_255/.3)]',
};

function GameIcon({
    game,
    size = 'md',
    muted,
}: {
    game: GameLook;
    size?: keyof typeof GAME_ICON_SIZES;
    muted?: boolean;
}) {
    return (
        <span
            aria-hidden
            className={cn(
                'grid flex-none place-items-center bg-[linear-gradient(145deg,var(--a),color-mix(in_srgb,var(--a)_50%,#000))] font-extrabold text-white',
                GAME_ICON_SIZES[size],
                muted && 'grayscale-[.6]',
            )}
            style={tint(game)}
        >
            {initials(game.name)}
        </span>
    );
}

function GameGlassButton({
    icon,
    onClick,
    children,
}: {
    icon: typeof PlayIcon;
    onClick?: () => void;
    children?: ReactNode;
}) {
    return (
        <Button
            className="border-white/22 bg-white/12 text-white hover:bg-white/20"
            onClick={onClick}
        >
            <HugeiconsIcon icon={icon} />
            {t(children)}
        </Button>
    );
}

function GamesLibrary({ loading, children }: { loading?: boolean } & Children) {
    return (
        <div
            className={cn(
                'grid min-h-0 flex-1 content-start overflow-x-hidden overflow-y-auto px-5 pt-5 pb-8',
                loading && 'overflow-hidden',
                loading ? 'gap-[18px]' : 'gap-4',
            )}
        >
            {t(children)}
        </div>
    );
}

function GamesHero({
    game,
    description,
    compact,
    onPlay,
    onTrailer,
    slides = 1,
    slide = 0,
    onSlide,
}: {
    game: GameLook;
    description: string;
    compact?: boolean;
    onPlay?: () => void;
    onTrailer?: () => void;
    slides?: number;
    slide?: number;
    onSlide?: (index: number) => void;
}) {
    return (
        <section
            key={game.id}
            aria-roledescription="carousel"
            className="relative flex min-h-[300px] items-end overflow-hidden rounded-[18px] bg-(--c) text-white after:absolute after:inset-0 after:bg-[linear-gradient(90deg,rgb(0_0_0/.72),rgb(0_0_0/.25)_60%,transparent)] after:content-['']"
            style={tint(game)}
        >
            <GameArt game={game} />
            <div className="relative z-1 grid max-w-[560px] gap-3 p-7 motion-safe:animate-in motion-safe:duration-300 motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1">
                <span className="inline-flex items-center gap-1.5 justify-self-start rounded-full border border-white/20 bg-white/14 px-2.5 py-1 text-xs">
                    <HugeiconsIcon icon={StarIcon} className="size-[17px]" />
                    {t('Featured')}
                </span>
                <span className="flex items-center gap-3">
                    <GameIcon game={game} />
                    <b className="text-[30px] font-semibold tracking-[-0.02em]">{t(game.name)}</b>
                </span>
                <span className="leading-normal opacity-85">{t(description)}</span>
                <div className="flex flex-wrap gap-2">
                    <Button variant="primary" onClick={onPlay}>
                        <HugeiconsIcon icon={PlayIcon} />
                        {t('Play')}
                    </Button>
                    {onTrailer ? (
                        <GameGlassButton icon={Video01Icon} onClick={onTrailer}>
                            {compact ? t('Trailer') : t('Watch the trailer')}
                        </GameGlassButton>
                    ) : null}
                </div>
            </div>
            {compact || slides < 2 ? null : (
                <span className="absolute end-3 bottom-3 z-1 flex">
                    {Array.from({ length: slides }, (_, index) => (
                        <button
                            key={index}
                            type="button"
                            aria-label={t('Show featured game {{a}} of {{b}}', {
                                a: index + 1,
                                b: slides,
                            })}
                            aria-current={index === slide}
                            onClick={() => onSlide?.(index)}
                            className="group grid h-6 cursor-pointer place-items-center px-[3px]"
                        >
                            <i className="block size-1.5 rounded-[3px] bg-white/40 transition-all group-hover:bg-white/70 group-aria-current:w-[18px] group-aria-current:bg-white" />
                        </button>
                    ))}
                </span>
            )}
        </section>
    );
}

function GamesHeading({
    title,
    count,
    aside,
}: {
    title: string;
    count?: number;
    aside?: ReactNode;
}) {
    return (
        <div className="mt-1 flex items-center gap-2">
            <h2 className="m-0 flex items-baseline gap-2 text-lg font-normal">
                <b className="font-semibold">{t(title)}</b>
                {count === undefined ? null : (
                    <span className="text-muted-foreground">{count}</span>
                )}
            </h2>
            {aside ? <span className="-my-2 ms-auto">{t(aside)}</span> : null}
        </div>
    );
}

function GamesColumns({ columns, children }: { columns: 1 | 2 | 3 | 4 } & Children) {
    return (
        <div
            className={cn(
                'grid gap-3.5',
                { 1: 'grid-cols-1', 2: 'grid-cols-2', 3: 'grid-cols-3', 4: 'grid-cols-4' }[columns],
            )}
        >
            {t(children)}
        </div>
    );
}

function GameThumb({ game }: { game: GameLook }) {
    return (
        <span
            className="relative h-[76px] w-[120px] flex-none overflow-hidden rounded-[10px] bg-(--c)"
            style={tint(game)}
        >
            <GameArt game={game} />
        </span>
    );
}

function GameResume({
    game,
    detail,
    compact,
    onPlay,
}: {
    game: GameLook;
    detail: string;
    compact?: boolean;
    onPlay?: () => void;
}) {
    return (
        <div
            className="group relative flex items-stretch gap-3.5 rounded-2xl border border-border bg-card p-2.5 shadow-[0_1px_2px_rgb(0_0_0/.04)] hover:border-[color-mix(in_oklab,var(--a)_45%,var(--border))] hover:shadow-[0_16px_32px_-20px_var(--a)] motion-safe:transition-[border-color,box-shadow,translate] motion-safe:duration-200 motion-safe:hover:-translate-y-0.5"
            style={tint(game)}
        >
            <span className="relative flex flex-none overflow-hidden rounded-[10px] [&>span]:motion-safe:transition-transform [&>span]:motion-safe:duration-500 group-hover:[&>span]:motion-safe:scale-105">
                <GameThumb game={game} />
            </span>
            <div className="grid min-w-0 flex-1 content-center gap-1.5">
                <span className="flex min-w-0 items-center gap-2">
                    <GameIcon game={game} size="sm" />
                    <b className="truncate font-semibold">{t(game.name)}</b>
                </span>
                <span className="truncate text-sm text-muted-foreground">{t(detail)}</span>
            </div>
            <span className="self-center">
                <Button
                    variant="primary"
                    size={compact ? 'icon-sm' : 'sm'}
                    aria-label={t('Play {{a}}', { a: game.name })}
                    onClick={onPlay}
                >
                    <HugeiconsIcon icon={PlayIcon} />
                    {compact ? null : t('Play')}
                </Button>
            </span>
        </div>
    );
}

function GameCover({
    game,
    tags,
    badge,
    compact,
    order = 0,
    onOpen,
    actions = [],
}: {
    game: GameLook;
    tags: string[];
    badge?: string;
    compact?: boolean;
    order?: number;
    onOpen?: () => void;
    actions?: { label: string; onSelect: () => void }[];
}) {
    return (
        <article
            className="group grid content-start gap-2.5 motion-safe:animate-in motion-safe:duration-300 motion-safe:fade-in-0 motion-safe:fill-mode-backwards motion-safe:slide-in-from-bottom-2"
            style={{ ...tint(game), animationDelay: `${order * 60}ms` }}
        >
            <button
                type="button"
                aria-label={t('Open {{a}}', { a: game.name })}
                onClick={onOpen}
                className="relative block aspect-square cursor-pointer overflow-hidden rounded-2xl bg-(--c) shadow-[0_1px_0_var(--border),inset_0_0_0_1px_rgb(255_255_255/.06)] outline-none hover:shadow-[0_22px_40px_-22px_var(--a),0_10px_24px_-16px_rgb(0_0_0/.5)] focus-visible:ring-3 focus-visible:ring-(--a) focus-visible:ring-offset-2 focus-visible:ring-offset-card motion-safe:transition-[translate,box-shadow] motion-safe:duration-200 motion-safe:hover:-translate-y-1"
            >
                <span className="absolute inset-0 motion-safe:transition-transform motion-safe:duration-700 motion-safe:ease-out motion-safe:group-hover:scale-[1.06]">
                    <GameArt game={game} />
                </span>
                <span className="absolute inset-x-0 bottom-0 h-2/5 bg-[linear-gradient(transparent,rgb(0_0_0/.45))]" />
                <span className="absolute inset-0 grid place-items-center opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 motion-safe:transition-opacity motion-safe:duration-200">
                    <span className="grid size-12 place-items-center rounded-full border border-white/30 bg-white/18 text-white shadow-[0_8px_24px_rgb(0_0_0/.35)] backdrop-blur-md motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-110">
                        <HugeiconsIcon icon={PlayIcon} className="size-5 translate-x-px" />
                    </span>
                </span>
                <GameIcon game={game} size="card" />
                {badge ? (
                    <span className="absolute end-2.5 top-2.5 rounded-full border border-white/20 bg-black/40 px-2 py-0.5 text-2xs font-semibold tracking-[.02em] text-white backdrop-blur-sm">
                        {t(badge)}
                    </span>
                ) : null}
            </button>
            <div className="grid min-w-0 gap-1">
                <span className="flex min-w-0 items-center gap-1.5">
                    <b className="min-w-0 flex-1 truncate font-semibold">{t(game.name)}</b>
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button
                                variant="ghost"
                                size="sm"
                                aria-label={t('More about {{a}}', { a: game.name })}
                            >
                                <HugeiconsIcon icon={MoreHorizontalIcon} />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" fit>
                            {actions.map((action) => (
                                <DropdownMenuItem key={action.label} onSelect={action.onSelect}>
                                    {t(action.label)}
                                </DropdownMenuItem>
                            ))}
                        </DropdownMenuContent>
                    </DropdownMenu>
                </span>
                <span className="flex min-w-0 flex-wrap gap-1 overflow-hidden">
                    {tags.slice(0, compact ? 1 : 2).map((tag) => (
                        <span
                            key={tag}
                            className="truncate rounded-full bg-[color-mix(in_oklab,var(--a)_12%,var(--secondary))] px-2 py-px text-xs text-[color-mix(in_oklab,var(--a)_55%,var(--foreground))]"
                        >
                            {t(tag)}
                        </span>
                    ))}
                </span>
            </div>
        </article>
    );
}

function GamesChips({ children }: Children) {
    return (
        <div className="-mx-1 -mt-1 flex min-h-8 flex-none [scrollbar-width:none] gap-2 overflow-x-auto px-1 py-0.5 phone:-mx-5 phone:min-h-10 phone:px-5">
            {t(children)}
        </div>
    );
}

function GamesPrivacyNote({ children }: Children) {
    return (
        <span className="text-xs text-muted-foreground">
            <HugeiconsIcon icon={LockIcon} className="inline-block size-[17px] align-[-2.55px]" />{' '}
            {t(children)}
        </span>
    );
}

function GamesSkeletonRow({ children }: Children) {
    return <div className="grid grid-cols-2 gap-3.5">{children}</div>;
}

function GameStageArea({
    compact,
    accent,
    side,
    children,
}: { compact?: boolean; accent: string; side?: ReactNode } & Children) {
    return (
        <div
            className="flex min-h-0 flex-1 bg-canvas bg-[radial-gradient(70%_70%_at_40%_50%,color-mix(in_srgb,var(--a)_22%,transparent),transparent)]"
            style={{ '--a': accent } as CSSProperties}
        >
            <div
                className={cn(
                    'flex min-w-0 flex-1 flex-col items-center justify-center',
                    compact ? 'p-2.5' : 'p-6',
                )}
            >
                {children}
            </div>
            {side}
        </div>
    );
}

function GameFrame({
    game,
    compact,
    full,
    cover,
    onLeave,
    children,
}: {
    game: GameLook;
    compact?: boolean;
    full?: boolean;
    cover?: boolean;
    onLeave?: () => void;
} & Children) {
    return (
        <div
            id={full ? undefined : 'game-stage'}
            className={cn(
                'relative flex max-h-full overflow-hidden bg-(--c) shadow-[0_24px_70px_rgb(0_0_0/.35)] [&:fullscreen]:rounded-none',
                cover
                    ? 'fixed inset-0 z-50 max-h-none rounded-none'
                    : full
                      ? 'flex-1 rounded-none'
                      : compact
                        ? 'aspect-3/4 w-full max-w-full rounded-[14px]'
                        : 'aspect-16/10 w-full max-w-[900px] rounded-[14px]',
            )}
            style={tint(game)}
        >
            {t(children)}
            {cover ? (
                <button
                    type="button"
                    onClick={() => {
                        if (document.fullscreenElement) void document.exitFullscreen();
                        onLeave?.();
                    }}
                    className="absolute top-3.5 left-1/2 flex -translate-x-1/2 cursor-pointer items-center gap-1.5 rounded-full bg-black/60 px-3 py-1.5 text-xs text-white hover:bg-black/75 focus-visible:outline-2 focus-visible:outline-white"
                >
                    <HugeiconsIcon icon={Minimize01Icon} className="size-[17px]" />{' '}
                    {t('Leave full screen')}
                </button>
            ) : null}
        </div>
    );
}

function GamePlay({
    src,
    title,
    onLoad,
    children,
}: {
    src: string;
    title: string;
    onLoad: () => void;
    children?: ReactNode;
}) {
    return (
        <>
            <iframe
                id="game-play"
                src={src}
                title={t(title)}
                allow="fullscreen; gamepad; autoplay"
                allowFullScreen
                onLoad={onLoad}
                className="absolute inset-0 size-full border-0"
            />
            {children ? <div className="absolute inset-0 flex bg-(--c)">{t(children)}</div> : null}
        </>
    );
}

function GameFullScreen({ children }: Children) {
    return (
        <div className="relative flex flex-1 bg-black">
            {t(children)}
            <span className="absolute top-3.5 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-black/60 px-3 py-1.5 text-xs text-white">
                <HugeiconsIcon icon={Minimize01Icon} className="size-[17px]" />{' '}
                {t('Esc to leave full screen')}
            </span>
        </div>
    );
}

function GameMessage({ children }: Children) {
    return (
        <div className="grid flex-1 place-items-center content-center gap-3 p-4 text-center text-white">
            {t(children)}
        </div>
    );
}

function GameMessageTitle({ children }: Children) {
    return <b className="font-semibold">{t(children)}</b>;
}

function GameMessageText({
    size = 'base',
    fade = 'more',
    children,
}: { size?: 'base' | 'xs'; fade?: 'some' | 'more' | 'most' } & Children) {
    return (
        <span
            className={cn(
                size === 'xs' && 'text-xs',
                { some: 'opacity-80', more: 'max-w-[300px] opacity-75', most: 'opacity-70' }[fade],
            )}
        >
            {t(children)}
        </span>
    );
}

function GameProgress({ value, accent }: { value: number; accent: string }) {
    return (
        <span className="h-1.5 w-[180px] overflow-hidden rounded-[3px] bg-white/15">
            <span className="block h-full" style={{ width: `${value}%`, background: accent }} />
        </span>
    );
}

function GameMessageActions({ children }: Children) {
    return <div className="flex flex-wrap justify-center gap-2">{t(children)}</div>;
}

function GameIntro({ game, children }: { game: GameLook } & Children) {
    return (
        <div className="relative grid flex-1 place-items-center after:absolute after:inset-0 after:bg-[rgb(5_6_20/.55)] after:content-['']">
            <GameArt game={game} />
            <div className="relative z-1 grid justify-items-center gap-3 p-4 text-center text-white">
                {t(children)}
            </div>
        </div>
    );
}

function GameIntroTitle({ children }: Children) {
    return <b className="text-[28px] font-semibold">{t(children)}</b>;
}

function GameBigPlay({ onClick, children }: { onClick?: () => void } & Children) {
    return (
        <Button variant="primary" className="h-10 px-[22px]" autoFocus onClick={onClick}>
            <HugeiconsIcon icon={PlayIcon} />
            {t(children)}
        </Button>
    );
}

function GameKeyList({ items }: { items: { label: string; keys: string[] }[] }) {
    return (
        <span className="flex flex-wrap justify-center gap-3.5 text-xs opacity-85">
            {items.map((item) => (
                <span key={item.label}>
                    {item.keys.map((key) => (
                        <GameKey key={key} glass>
                            {key}
                        </GameKey>
                    ))}{' '}
                    {t(item.label)}
                </span>
            ))}
        </span>
    );
}

function GameKey({ glass, children }: { glass?: boolean } & Children) {
    return (
        <kbd
            className={cn(
                'rounded-sm border px-1.5 py-px font-sans text-2xs leading-[14px]',
                glass
                    ? 'border-white/30 bg-white/14 text-white'
                    : 'border-border-strong text-muted-foreground',
            )}
        >
            {t(children)}
        </kbd>
    );
}

function GameHint({ children }: Children) {
    return <span className="mt-2 text-xs text-muted-foreground">{t(children)}</span>;
}

function GameTitleBlock({ game, detail }: { game: GameLook; detail?: string }) {
    return (
        <>
            <GameIcon game={game} size="sm" />
            <b className="text-md font-semibold">{t(game.name)}</b>
            {detail ? <span className="text-sm text-muted-foreground">{t(detail)}</span> : null}
        </>
    );
}

function GameSide({ full, children }: { full?: boolean } & Children) {
    return (
        <aside
            className={cn(
                'flex flex-none [scrollbar-width:thin] flex-col gap-5 overflow-y-auto bg-card p-5 text-base motion-safe:animate-in motion-safe:duration-300 motion-safe:fade-in-0 [&>:last-child]:mt-auto',
                full
                    ? 'min-h-0 w-full flex-1'
                    : 'w-[300px] border-s border-border motion-safe:slide-in-from-right-2',
            )}
        >
            {t(children)}
        </aside>
    );
}

function GameSideHeader({ game, tags, host }: { game: GameLook; tags: string[]; host: string }) {
    return (
        <div
            className="relative isolate flex flex-none items-center gap-3 overflow-hidden rounded-2xl bg-(--c) p-3.5 text-white shadow-[0_14px_30px_-18px_var(--a),inset_0_0_0_1px_rgb(255_255_255/.08)] after:absolute after:inset-0 after:-z-1 after:bg-[linear-gradient(90deg,rgb(0_0_0/.55),rgb(0_0_0/.45)_65%,rgb(0_0_0/.2))] after:content-['']"
            style={tint(game)}
        >
            <span className="absolute inset-0 -z-2">
                <GameArt game={game} />
            </span>
            <GameIcon game={game} />
            <div className="grid min-w-0 flex-1 gap-1">
                <b className="truncate text-lg leading-tight font-semibold tracking-[-0.01em]">
                    {t(game.name)}
                </b>
                <span className="truncate text-xs text-white/70">{host}</span>
                <span className="mt-0.5 flex min-w-0 flex-wrap gap-1">
                    {tags.map((tag) => (
                        <span
                            key={tag}
                            className="rounded-full border border-white/18 bg-white/12 px-2 py-px text-2xs whitespace-nowrap backdrop-blur-sm"
                        >
                            {t(tag)}
                        </span>
                    ))}
                </span>
            </div>
        </div>
    );
}

function GameSideSection({ title, aside, children }: { title: string; aside?: string } & Children) {
    return (
        <section className="grid flex-none gap-2.5">
            <span className="flex items-baseline gap-2">
                <b className="text-md font-semibold">{t(title)}</b>
                {aside ? <span className="text-xs text-muted-foreground">{t(aside)}</span> : null}
            </span>
            {t(children)}
        </section>
    );
}

function GameStats({ items }: { items: { value: string; label: string }[] }) {
    return (
        <div className="flex rounded-xl border border-border bg-secondary py-2.5">
            {items.map((item) => (
                <span
                    key={item.label}
                    className="grid min-w-0 flex-auto gap-0.5 border-s border-border px-3 first:border-0"
                >
                    <b className="text-lg font-semibold whitespace-nowrap tabular-nums">
                        {item.value}
                    </b>
                    <span className="truncate text-xs text-muted-foreground">{t(item.label)}</span>
                </span>
            ))}
        </div>
    );
}

function GameControls({ items }: { items: { label: string; keys: string[] }[] }) {
    return (
        <div className="grid gap-2">
            {items.map((item) => (
                <span key={item.label} className="flex items-center justify-between">
                    {t(item.label)}
                    <span>
                        {item.keys.map((key) => (
                            <GameKey key={key}>{key}</GameKey>
                        ))}
                    </span>
                </span>
            ))}
        </div>
    );
}

function GameAbout({ children }: Children) {
    return <span className="leading-normal text-muted-foreground">{t(children)}</span>;
}

function GameSideActions({ game, children }: { game: GameLook } & Children) {
    return (
        <div className="grid grid-cols-3 gap-2" style={tint(game)}>
            {t(children)}
        </div>
    );
}

function GameSideAction({
    icon,
    done,
    onClick,
    children,
}: { icon: typeof PlayIcon; done?: boolean; onClick?: () => void } & Children) {
    return (
        <button
            type="button"
            onClick={onClick}
            className={cn(
                'grid cursor-pointer justify-items-center gap-1.5 rounded-xl border border-border bg-card px-1 pt-2.5 pb-2 text-xs font-medium outline-none hover:border-[color-mix(in_oklab,var(--a)_45%,var(--border))] hover:bg-[color-mix(in_oklab,var(--a)_7%,var(--card))] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-safe:transition-colors [&_svg]:size-[18px] [&_svg]:text-[color-mix(in_oklab,var(--a)_70%,var(--foreground))]',
                done &&
                    'border-[color-mix(in_oklab,var(--a)_55%,var(--border))] bg-[color-mix(in_oklab,var(--a)_10%,var(--card))]',
            )}
        >
            <HugeiconsIcon icon={icon} />
            <span className="max-w-full truncate" aria-live="polite">
                {t(children)}
            </span>
        </button>
    );
}

function GameNextList({
    games,
    onOpen,
}: {
    games: (GameLook & { tags: string[] })[];
    onOpen?: (id: string) => void;
}) {
    return (
        <div className="grid gap-2">
            {games.map((game, order) => (
                <button
                    type="button"
                    key={game.id}
                    aria-label={t('Play {{a}}', { a: game.name })}
                    onClick={() => onOpen?.(game.id)}
                    className="group flex cursor-pointer items-center gap-3 rounded-xl border border-border bg-card p-2 text-start outline-none hover:border-[color-mix(in_oklab,var(--a)_45%,var(--border))] hover:shadow-[0_14px_28px_-18px_var(--a)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-safe:animate-in motion-safe:transition-[border-color,box-shadow,translate] motion-safe:duration-200 motion-safe:fade-in-0 motion-safe:fill-mode-backwards motion-safe:slide-in-from-bottom-1 motion-safe:hover:-translate-y-0.5"
                    style={{ ...tint(game), animationDelay: `${120 + order * 60}ms` }}
                >
                    <span className="relative grid h-14 w-[84px] flex-none place-items-center overflow-hidden rounded-lg bg-(--c)">
                        <span className="absolute inset-0 motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-110">
                            <GameArt game={game} />
                        </span>
                        <span className="relative grid size-7 place-items-center rounded-full border border-white/30 bg-white/18 text-white shadow-[0_6px_16px_rgb(0_0_0/.35)] backdrop-blur-md group-hover:border-transparent group-hover:bg-(--a) motion-safe:transition-[background-color,border-color,scale] motion-safe:duration-200 motion-safe:group-hover:scale-110">
                            <HugeiconsIcon icon={PlayIcon} className="size-3.5 translate-x-px" />
                        </span>
                    </span>
                    <span className="grid min-w-0 flex-1 gap-1">
                        <b className="truncate font-semibold">{t(game.name)}</b>
                        <span className="truncate text-xs text-muted-foreground">
                            {game.tags.join(' · ')}
                        </span>
                    </span>
                </button>
            ))}
        </div>
    );
}

export {
    GamePlay,
    GameAbout,
    GameArt,
    GameBigPlay,
    GameControls,
    GameCover,
    GameFrame,
    GameFullScreen,
    GameGlassButton,
    GameHint,
    GameIcon,
    GameIntro,
    GameIntroTitle,
    GameKeyList,
    GameMessage,
    GameMessageActions,
    GameMessageText,
    GameMessageTitle,
    GameNextList,
    GameProgress,
    GameResume,
    GamesChips,
    GamesColumns,
    GameSide,
    GameSideAction,
    GameSideActions,
    GameSideHeader,
    GameSideSection,
    GamesHeading,
    GamesHero,
    GamesLibrary,
    GamesPrivacyNote,
    GamesSkeletonRow,
    GameStageArea,
    GameStats,
    GameTitleBlock,
};
export type { GameLook };

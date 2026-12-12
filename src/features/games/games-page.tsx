import {
    ArrowLeft01Icon,
    ArrowUpRight01Icon,
    GameController03Icon,
    GithubIcon,
    Globe02Icon,
    LinkSquare02Icon,
    PlayIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { Link } from '@tanstack/react-router';
import { useEffect, useState } from 'react';

import { countPlay } from './games.functions';

import { SiteFooter } from '@/components/layout/site-footer';
import { Button } from '@/components/ui/button';
import { EmptyArt, PageHero } from '@/features/api/components/page-art';
import { cn } from '@/lib/utils';

import { GAMES, type Game } from './games';

const CARD =
    'flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-soft dark:border-white/10 dark:bg-zinc-900';

/** /games: the games, one card each. */
export function GamesPage({ plays = {} }: { plays?: Record<string, number> }) {
    return (
        <main id="main" className="page-scroll min-h-0 flex-1 overflow-y-auto">
            <div data-enter-group>
                <PageHero
                    title="Games"
                    lede={`${GAMES.length} small games for a break, played right here in your browser.`}
                    art={<EmptyArt icon={GameController03Icon} />}
                />
                <ul className="sec-cascade grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    {GAMES.map((game) => (
                        <li key={game.id} className={CARD}>
                            <Trailer game={game} />
                            <GameDetails game={game} plays={plays[game.id] ?? 0} />
                        </li>
                    ))}
                </ul>
            </div>
            <SiteFooter withinPage className="pt-6" />
        </main>
    );
}

/** The trailer's thumbnail; the video itself loads only when asked for (privacy-enhanced player). */
function Trailer({ game }: { game: Game }) {
    const [playing, setPlaying] = useState(false);
    if (!game.trailer)
        return (
            <div
                className="grid aspect-video w-full place-items-center"
                style={{ backgroundColor: game.color }}
            >
                <img
                    src={game.icon}
                    alt=""
                    width={96}
                    height={96}
                    loading="lazy"
                    className="size-24 rounded-2xl shadow-md"
                />
            </div>
        );
    if (playing)
        return (
            <iframe
                src={`https://www.youtube-nocookie.com/embed/${game.trailer}?autoplay=1&rel=0`}
                title={`${game.name} trailer`}
                allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                allowFullScreen
                className="aspect-video w-full border-0 bg-black"
            />
        );
    return (
        <button
            type="button"
            onClick={() => setPlaying(true)}
            aria-label={`Watch the ${game.name} trailer`}
            className="group relative aspect-video w-full overflow-hidden outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-inset"
            style={{ backgroundColor: game.color }}
        >
            <img
                src={`https://i.ytimg.com/vi/${game.trailer}/maxresdefault.jpg`}
                alt=""
                loading="lazy"
                className="size-full object-cover motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-105"
            />
            <span className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/0 to-black/0" />
            <span className="absolute inset-0 grid place-items-center">
                <span className="grid size-14 place-items-center rounded-full bg-white/90 text-slate-900 shadow-lg motion-safe:transition-transform motion-safe:group-hover:scale-110">
                    <HugeiconsIcon icon={PlayIcon} size={22} className="ml-0.5" />
                </span>
            </span>
            <span className="absolute bottom-3 left-3 flex items-center gap-2 text-sm font-medium text-white">
                <img
                    src={game.icon}
                    alt=""
                    width={32}
                    height={32}
                    loading="lazy"
                    className="size-8 rounded-lg shadow-md"
                />
                Watch trailer
            </span>
        </button>
    );
}

function IconLink({ href, label, icon }: { href: string; label: string; icon: IconSvgElement }) {
    return (
        <Button variant="outline" size="icon-sm" asChild>
            <a href={href} target="_blank" rel="noreferrer" aria-label={label} title={label}>
                <HugeiconsIcon icon={icon} size={15} />
            </a>
        </Button>
    );
}

function GameDetails({ game, plays }: { game: Game; plays: number }) {
    return (
        <div className="flex flex-1 flex-col gap-3 p-4">
            <div className="grid gap-1.5">
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                    <Link
                        to="/games/$game"
                        params={{ game: game.id }}
                        className="hover:text-brand-700 dark:hover:text-brand-300"
                    >
                        {game.name}
                    </Link>
                </h2>
                {plays > 0 && (
                    <p className="text-xs text-subtle">
                        {plays.toLocaleString()} {plays === 1 ? 'play' : 'plays'}
                    </p>
                )}
                <ul aria-label="Tags" className="flex flex-wrap gap-1.5">
                    {game.tags.map((tag) => (
                        <li
                            key={tag}
                            className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600 dark:bg-white/5 dark:text-slate-300"
                        >
                            {tag}
                        </li>
                    ))}
                </ul>
                <p className="text-sm text-slate-600 dark:text-slate-300">{game.blurb}</p>
                {game.stores && (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                        Also on{' '}
                        {game.stores.map((store, i) => (
                            <span key={store.href}>
                                {i > 0 && ' · '}
                                <a
                                    href={store.href}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="underline underline-offset-2 hover:text-slate-900 dark:hover:text-white"
                                >
                                    {store.label}
                                </a>
                            </span>
                        ))}
                    </p>
                )}
            </div>
            <div className="mt-auto flex items-center gap-2">
                <Button variant="primary" size="sm" asChild>
                    <Link to="/games/$game" params={{ game: game.id }}>
                        <HugeiconsIcon icon={GameController03Icon} size={15} />
                        Play
                    </Link>
                </Button>
                <div className="ml-auto flex items-center gap-2">
                    <IconLink href={game.repo} label="Source on GitHub" icon={GithubIcon} />
                    <IconLink href={game.url} label="Game website" icon={Globe02Icon} />
                    {game.details && (
                        <IconLink
                            href={game.details}
                            label="Project page"
                            icon={ArrowUpRight01Icon}
                        />
                    )}
                </div>
            </div>
        </div>
    );
}

/** /games/<id>: the game fills the page, with a way back and a way out to its own site. */
export function GamePage({ game }: { game: Game }) {
    const [loaded, setLoaded] = useState(false);
    useEffect(() => {
        void countPlay({ data: { game: game.id } }).catch(() => undefined);
    }, [game.id]);
    return (
        <main id="main" className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden">
            <div data-enter-group className="flex min-h-0 flex-1 flex-col gap-3">
                <div
                    className={cn(
                        CARD,
                        'min-h-12 flex-row flex-wrap items-center gap-2 px-2 py-2 sm:px-3',
                    )}
                >
                    <Button variant="ghost" size="sm" asChild>
                        <Link to="/games" aria-label="All games">
                            <HugeiconsIcon icon={ArrowLeft01Icon} size={16} />
                            <span className="hidden sm:inline">All games</span>
                        </Link>
                    </Button>
                    <h1 className="min-w-0 truncate text-sm font-semibold">{game.name}</h1>
                    <Button variant="outline" size="sm" className="ml-auto" asChild>
                        <a href={game.url} target="_blank" rel="noreferrer">
                            <HugeiconsIcon icon={LinkSquare02Icon} size={14} />
                            <span className="hidden sm:inline">Open in new tab</span>
                            <span className="sr-only sm:hidden">Open in new tab</span>
                        </a>
                    </Button>
                </div>
                <div className={cn(CARD, 'relative min-h-[420px] flex-1')}>
                    {!loaded && (
                        <div
                            aria-hidden
                            className="sk absolute inset-0 rounded-none"
                            style={{ backgroundColor: game.color }}
                        />
                    )}
                    <iframe
                        key={game.id}
                        src={game.url}
                        title={game.name}
                        onLoad={() => setLoaded(true)}
                        allow="fullscreen; gamepad; autoplay"
                        allowFullScreen
                        className="size-full flex-1 border-0"
                        style={{ backgroundColor: game.color }}
                    />
                </div>
            </div>
        </main>
    );
}

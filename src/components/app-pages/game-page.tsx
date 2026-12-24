import {
    ArrowLeft02Icon,
    CheckmarkCircle02Icon,
    Copy01Icon,
    InformationCircleIcon,
    LinkSquare02Icon,
    Maximize01Icon,
    RefreshIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useNavigate } from '@tanstack/react-router';
import { type ReactNode, useEffect, useState } from 'react';

import { AppShell } from '@/components/shell/app-shell';
import { Button } from '@/components/ui/button';
import {
    GameAbout,
    GameArt,
    GameBigPlay,
    GameFrame,
    GameFullScreen,
    GameGlassButton,
    GameHint,
    GameIcon,
    GameIntro,
    GameIntroTitle,
    GameMessage,
    GameMessageActions,
    GameMessageText,
    GameMessageTitle,
    GameNextList,
    GameProgress,
    GamesPrivacyNote,
    GameSide,
    GameSideAction,
    GameSideActions,
    GameSideHeader,
    GameSideSection,
    GamePlay,
    GameStageArea,
    GameStats,
    GameTitleBlock,
} from '@/components/ui/games';
import { PlainPageBody } from '@/components/ui/misc-pages';
import { BarDivider, BarSpacer, TaskBar } from '@/components/ui/workspace';
import { findGame, type Game, GAMES } from '@/lib/games';

function playStats(played: string) {
    const [sessions = '', time = '', last = ''] = played.split(' · ');
    return [
        {
            value: sessions.replace(/ sessions?$/, ''),
            label: sessions.endsWith(' session') ? 'session' : 'sessions',
        },
        { value: time.replace(/ min$/, ''), label: 'played' },
        { value: last.charAt(0).toUpperCase() + last.slice(1), label: 'last played' },
    ];
}

function nextGames(game: Game) {
    const index = GAMES.indexOf(game);
    return [1, 2].map((step) => GAMES[(index + step) % GAMES.length] ?? game);
}

type Frame = {
    progress: number;
    live?: boolean;
    round: number;
    onPlay: () => void;
    onLoaded: () => void;
    onOpenSite?: () => void;
};

function frameContent(game: Game, state: string, frame: Frame): ReactNode {
    if (frame.live && (state === 'load' || state === 'ready')) {
        return (
            <GamePlay key={frame.round} src={game.url} title={game.name} onLoad={frame.onLoaded}>
                {state === 'load' ? (
                    <GameMessage>
                        <GameIcon game={game} size="lg" />
                        <GameMessageTitle>Loading {game.name}…</GameMessageTitle>
                        <GameMessageText size="xs" fade="most">
                            Opening the game from {game.host}
                        </GameMessageText>
                    </GameMessage>
                ) : null}
            </GamePlay>
        );
    }
    if (state === 'load') {
        return (
            <GameMessage>
                <GameIcon game={game} size="lg" />
                <GameMessageTitle>Loading {game.name}…</GameMessageTitle>
                <GameProgress value={frame.progress} accent={game.accent} />
                <GameMessageText size="xs" fade="most">
                    Opening the game from {game.host}
                </GameMessageText>
            </GameMessage>
        );
    }
    if (state === 'err') {
        return (
            <GameMessage>
                <GameIcon game={game} size="lg" muted />
                <GameMessageTitle>{game.name} didn’t load</GameMessageTitle>
                <GameMessageText>
                    It’s hosted at {game.host}, which couldn’t be reached. Check your connection.
                </GameMessageText>
                <GameMessageActions>
                    <Button variant="primary" onClick={frame.onPlay}>
                        <HugeiconsIcon icon={RefreshIcon} />
                        Try again
                    </Button>
                    {frame.onOpenSite ? (
                        <GameGlassButton icon={LinkSquare02Icon} onClick={frame.onOpenSite}>
                            Open in a new tab
                        </GameGlassButton>
                    ) : null}
                </GameMessageActions>
            </GameMessage>
        );
    }
    if (state === 'intro') {
        return (
            <GameIntro game={game}>
                <GameIcon game={game} size="lg" />
                <GameIntroTitle>{game.name}</GameIntroTitle>
                <GameMessageText fade="some">
                    {game.length ?? game.tags.join(' · ')}
                </GameMessageText>
                <GameBigPlay onClick={frame.onPlay}>Play</GameBigPlay>
            </GameIntro>
        );
    }
    return <GameArt game={game} fill="frame" />;
}

const LOAD_TIMEOUT_MS = 20000;

export default function GamePage({
    state,
    gameId = 'bloop',
    live,
}: {
    state: string;
    gameId?: string;
    live?: boolean;
}) {
    const navigate = useNavigate();
    const [fullScreen, setFullScreen] = useState(false);
    const [info, setInfo] = useState(false);
    const [copied, setCopied] = useState(false);
    const [phase, setPhase] = useState(live ? 'intro' : state);
    const [progress] = useState(45);
    const [round, setRound] = useState(0);
    const game = findGame(gameId) ?? GAMES[1];
    const full = phase === 'full' || (fullScreen && !live);
    const openSite = () => window.open(game.url, '_blank', 'noopener');
    const frame: Frame = {
        progress,
        live,
        round,
        onPlay: () => {
            setRound((value) => value + 1);
            setPhase('load');
        },
        onLoaded: () => setPhase((now) => (now === 'load' ? 'ready' : now)),
        onOpenSite: openSite,
    };
    useEffect(() => {
        if (!live || phase !== 'load') return;
        const timer = window.setTimeout(() => setPhase('err'), LOAD_TIMEOUT_MS);
        return () => window.clearTimeout(timer);
    }, [live, phase, round]);
    const open = (id: string) => void navigate({ to: '/games/$gameId', params: { gameId: id } });
    useEffect(() => {
        if (!copied) return;
        const timer = window.setTimeout(() => setCopied(false), 2000);
        return () => window.clearTimeout(timer);
    }, [copied]);
    useEffect(() => {
        if (!fullScreen) return;
        const sync = () => {
            if (!document.fullscreenElement) setFullScreen(false);
        };
        document.addEventListener('fullscreenchange', sync);
        return () => document.removeEventListener('fullscreenchange', sync);
    }, [fullScreen]);
    useEffect(() => {
        if (!fullScreen) return;
        const leave = (event: KeyboardEvent) => {
            if (event.key === 'Escape') setFullScreen(false);
        };
        window.addEventListener('keydown', leave);
        return () => window.removeEventListener('keydown', leave);
    }, [fullScreen]);
    return (
        <AppShell toolName={game.name} page="Games">
            {(size) => {
                const phone = size === 'phone';
                const desktop = size === 'desktop';
                const side = (
                    <GameSide full={phone}>
                        <GameSideHeader game={game} tags={game.tags} host={game.host} />
                        {game.played && !live ? (
                            <GameSideSection title="Your play" aside="on this device">
                                <GameStats items={playStats(game.played)} />
                            </GameSideSection>
                        ) : null}
                        <GameSideSection title="About">
                            <GameAbout>{game.description}</GameAbout>
                        </GameSideSection>
                        <GameSideActions game={game}>
                            <GameSideAction
                                icon={copied ? CheckmarkCircle02Icon : Copy01Icon}
                                done={copied}
                                onClick={() => {
                                    void navigator.clipboard.writeText(window.location.href);
                                    setCopied(true);
                                }}
                            >
                                {copied ? 'Copied' : 'Copy link'}
                            </GameSideAction>
                            <GameSideAction
                                icon={RefreshIcon}
                                onClick={() => {
                                    setInfo(false);
                                    frame.onPlay();
                                }}
                            >
                                Reload
                            </GameSideAction>
                            <GameSideAction icon={LinkSquare02Icon} onClick={openSite}>
                                New tab
                            </GameSideAction>
                        </GameSideActions>
                        <GameSideSection title="Play next">
                            <GameNextList games={nextGames(game)} onOpen={open} />
                        </GameSideSection>
                        <GamesPrivacyNote>
                            {game.name} runs on its own site. DevTools only counts your time on this
                            device.
                        </GamesPrivacyNote>
                    </GameSide>
                );
                if (full) {
                    return (
                        <PlainPageBody>
                            <GameFullScreen>
                                <GameFrame game={game} full>
                                    {frameContent(game, phase, frame)}
                                </GameFrame>
                            </GameFullScreen>
                        </PlainPageBody>
                    );
                }
                return (
                    <PlainPageBody>
                        <TaskBar>
                            <Button
                                variant="ghost"
                                size={phone ? 'icon-sm' : 'sm'}
                                aria-label="Games"
                                onClick={() => void navigate({ to: '/games' })}
                            >
                                <HugeiconsIcon icon={ArrowLeft02Icon} />
                                {phone ? null : 'Games'}
                            </Button>
                            <BarDivider />
                            <GameTitleBlock
                                game={game}
                                detail={phone ? undefined : game.tags.join(' · ')}
                            />
                            <BarSpacer />
                            {phone ? null : (
                                <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    aria-label="Open in a new tab"
                                    title={`Open ${game.host} in a new tab`}
                                    onClick={openSite}
                                >
                                    <HugeiconsIcon icon={LinkSquare02Icon} />
                                </Button>
                            )}
                            {desktop ? null : (
                                <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    aria-label="About this game"
                                    aria-pressed={info}
                                    onClick={() => setInfo(!info)}
                                >
                                    <HugeiconsIcon icon={InformationCircleIcon} />
                                </Button>
                            )}
                            <Button
                                variant="primary"
                                size={phone ? 'icon-sm' : 'sm'}
                                aria-label="Full screen"
                                onClick={() => {
                                    setFullScreen(true);
                                    if (live)
                                        void document
                                            .getElementById('game-stage')
                                            ?.requestFullscreen()
                                            .catch(() => undefined);
                                }}
                            >
                                <HugeiconsIcon icon={Maximize01Icon} />
                                {phone ? null : 'Full screen'}
                            </Button>
                        </TaskBar>
                        {phone && info ? (
                            side
                        ) : (
                            <GameStageArea
                                compact={phone}
                                accent={game.accent}
                                side={desktop || info ? side : null}
                            >
                                <GameFrame
                                    game={game}
                                    compact={phone}
                                    cover={fullScreen}
                                    onLeave={() => setFullScreen(false)}
                                >
                                    {frameContent(game, phase, frame)}
                                </GameFrame>
                                {phone && phase === 'ready' ? (
                                    <GameHint>Turn your phone for a bigger view</GameHint>
                                ) : null}
                            </GameStageArea>
                        )}
                    </PlainPageBody>
                );
            }}
        </AppShell>
    );
}

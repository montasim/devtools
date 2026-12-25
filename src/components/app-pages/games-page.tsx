import { GameController03Icon, Search01Icon } from '@hugeicons/core-free-icons';
import { useNavigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';

import { AppShell } from '@/components/shell/app-shell';
import { Button } from '@/components/ui/button';
import {
    GameCover,
    GameResume,
    GamesChips,
    GamesColumns,
    GamesHeading,
    GamesHero,
    GamesLibrary,
    GamesPrivacyNote,
    GamesSkeletonRow,
} from '@/components/ui/games';
import { Input } from '@/components/ui/input';
import { KeepSkeleton } from '@/components/ui/keep';
import {
    FilterBox,
    FilterChip,
    GroupGlyph,
    GroupHeader,
    LauncherBody,
    NoMatch,
} from '@/components/ui/launcher';
import { GAMES } from '@/lib/games';
import { ART_HUES } from '@/lib/tool-art';
import { motionAllowed } from '@/lib/appearance';
import { foundIn, t } from '@/lib/language';

const COLUMNS = { phone: 2, tablet: 3, desktop: 4 } as const;
const ALL = 'All';
const SLIDE_SECONDS = 8;
const TAGS = [...new Set(GAMES.flatMap((game) => game.tags))];
const PLAYED = GAMES.filter((game) => game.played).length;

export default function GamesPage({ state }: { state: string }) {
    const fresh = state === 'fresh';
    const navigate = useNavigate();
    const [slide, setSlide] = useState(1);
    const [tag, setTag] = useState(ALL);
    const [query, setQuery] = useState(state === 'nomatch' ? 'chess' : '');
    const [hidden, setHidden] = useState<string[]>([]);
    const [copied, setCopied] = useState('');
    const open = (gameId: string) => void navigate({ to: '/games/$gameId', params: { gameId } });
    useEffect(() => {
        if (state !== 'ready' || !motionAllowed()) return;
        const timer = window.setTimeout(
            () => setSlide((index) => (index + 1) % GAMES.length),
            SLIDE_SECONDS * 1000,
        );
        return () => window.clearTimeout(timer);
    }, [slide, state]);
    const featured = GAMES[slide] ?? GAMES[0];
    const playing = fresh ? [] : GAMES.filter((game) => game.played && !hidden.includes(game.id));
    const words = query.trim().toLowerCase();
    const shown = GAMES.filter(
        (game) =>
            (tag === ALL || game.tags.includes(tag)) &&
            foundIn(words, [game.name, ...game.tags, game.description]),
    );
    const reset = () => {
        setQuery('');
        setTag(ALL);
    };
    return (
        <AppShell toolName="Games" page="Games">
            {(size) => {
                const phone = size === 'phone';
                const columns = COLUMNS[size];
                const header = (
                    <GroupHeader
                        glyph={
                            <GroupGlyph
                                icon={GameController03Icon}
                                hue={ART_HUES.violet}
                                size={36}
                            />
                        }
                        title="Games"
                        detail={
                            phone
                                ? t('{{a}} games · they run in your browser', { a: GAMES.length })
                                : t(
                                      '{{a}} small games for a break · {{b}} played on this device · they run in your browser',
                                      { a: GAMES.length, b: fresh ? 'none' : PLAYED },
                                  )
                        }
                    >
                        {phone ? null : (
                            <FilterBox>
                                <Input
                                    icon={Search01Icon}
                                    type="search"
                                    placeholder={t('Search games')}
                                    aria-label={t('Search games')}
                                    value={query}
                                    onChange={(event) => setQuery(event.target.value)}
                                />
                            </FilterBox>
                        )}
                    </GroupHeader>
                );
                if (state === 'load') {
                    return (
                        <LauncherBody>
                            {header}
                            <GamesLibrary loading>
                                <KeepSkeleton width="100%" height={phone ? 260 : 300} />
                                {phone ? null : (
                                    <>
                                        <KeepSkeleton width="30%" height={18} />
                                        <GamesSkeletonRow>
                                            <KeepSkeleton width="100%" height={96} />
                                            <KeepSkeleton width="100%" height={96} />
                                        </GamesSkeletonRow>
                                    </>
                                )}
                                <KeepSkeleton width="20%" height={18} />
                                <GamesColumns columns={columns}>
                                    {GAMES.slice(0, columns).map((game) => (
                                        <KeepSkeleton
                                            key={game.id}
                                            width="100%"
                                            height={phone ? 200 : 240}
                                        />
                                    ))}
                                </GamesColumns>
                            </GamesLibrary>
                        </LauncherBody>
                    );
                }
                return (
                    <LauncherBody>
                        {header}
                        <GamesLibrary>
                            <GamesHero
                                game={featured}
                                description={featured.description}
                                compact={phone}
                                onPlay={() => open(featured.id)}
                                slides={GAMES.length}
                                slide={slide}
                                onSlide={setSlide}
                            />
                            {playing.length === 0 ? null : (
                                <>
                                    <GamesHeading title="Recently played" count={playing.length} />
                                    <GamesColumns columns={phone ? 1 : 2}>
                                        {playing.slice(0, phone ? 1 : 2).map((game) => (
                                            <GameResume
                                                key={game.id}
                                                game={game}
                                                detail={game.played}
                                                compact={phone}
                                                onPlay={() => open(game.id)}
                                            />
                                        ))}
                                    </GamesColumns>
                                </>
                            )}
                            <GamesHeading title="All games" count={shown.length} />
                            <GamesChips>
                                {[ALL, ...TAGS].map((item) => (
                                    <FilterChip
                                        key={item}
                                        on={tag === item}
                                        onClick={() => setTag(item)}
                                    >
                                        {`${item} · ${item === ALL ? GAMES.length : GAMES.filter((game) => game.tags.includes(item)).length}`}
                                    </FilterChip>
                                ))}
                            </GamesChips>
                            {shown.length === 0 ? (
                                <NoMatch
                                    icon={Search01Icon}
                                    title={t('No games match “{{a}}”', { a: query.trim() || tag })}
                                    detail="Try another word or kind of game, or see all four."
                                >
                                    <Button onClick={reset}>{t('Show all games')}</Button>
                                </NoMatch>
                            ) : (
                                <GamesColumns columns={columns}>
                                    {shown.map((game, index) => (
                                        <GameCover
                                            key={game.id}
                                            game={game}
                                            tags={game.tags}
                                            badge={
                                                fresh ? undefined : game.played ? 'Played' : 'New'
                                            }
                                            order={index}
                                            compact={phone}
                                            onOpen={() => open(game.id)}
                                            actions={[
                                                {
                                                    label: 'Play',
                                                    onSelect: () => open(game.id),
                                                },
                                                {
                                                    label:
                                                        copied === game.id
                                                            ? 'Link copied'
                                                            : 'Copy link',
                                                    onSelect: () => {
                                                        void navigator.clipboard.writeText(
                                                            `${window.location.origin}/games/${game.id}`,
                                                        );
                                                        setCopied(game.id);
                                                    },
                                                },
                                                ...(game.host
                                                    ? [
                                                          {
                                                              label: 'Open its site',
                                                              onSelect: () =>
                                                                  window.open(
                                                                      `https://${game.host}`,
                                                                      '_blank',
                                                                      'noopener',
                                                                  ),
                                                          },
                                                      ]
                                                    : []),
                                                ...(playing.includes(game)
                                                    ? [
                                                          {
                                                              label: 'Remove from Recently played',
                                                              onSelect: () =>
                                                                  setHidden((all) => [
                                                                      ...all,
                                                                      game.id,
                                                                  ]),
                                                          },
                                                      ]
                                                    : []),
                                            ]}
                                        />
                                    ))}
                                </GamesColumns>
                            )}
                            <GamesPrivacyNote>
                                {t(
                                    'The games run on their own sites inside a frame. Nothing about you is sent to them, and what you play is only counted on this device.',
                                )}
                            </GamesPrivacyNote>
                        </GamesLibrary>
                    </LauncherBody>
                );
            }}
        </AppShell>
    );
}

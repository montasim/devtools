import type { GameLook } from '@/components/ui/games';

export type Game = GameLook & {
    description: string;
    tags: string[];
    trailer: boolean;
    played: string;
    url: string;
    host: string;
    length?: string;
};

export const GAMES: Game[] = [
    {
        id: 'air-traffic-control',
        url: 'https://airtrafficcontrol.netlify.app/',
        host: 'airtrafficcontrol.netlify.app',
        name: 'Air Traffic Control',
        description:
            'Draw flight paths for three kinds of aircraft across varied airfields, avoid collisions and build a local career.',
        tags: ['Arcade', 'Offline'],
        colour: '#254039',
        accent: '#5fd3a1',
        trailer: true,
        played: '6 sessions · 1 h 12 min · 3 days ago',
    },
    {
        id: 'bloop',
        url: 'https://playbloop.netlify.app/',
        host: 'playbloop.netlify.app',
        name: 'Bloop',
        description:
            'Roll a glowing wisp through 30 hand-built night-garden levels: switch colours, flip gravity, push crates and stomp beetles.',
        tags: ['Platformer', 'Physics'],
        colour: '#0a0d26',
        accent: '#8b7bff',
        trailer: true,
        played: '9 sessions · 2 h 05 min · yesterday',
        length: '30 levels · about 2 hours',
    },
    {
        id: 'orbline',
        url: 'https://orbline.netlify.app/',
        host: 'orbline.netlify.app',
        name: 'Orbline',
        description:
            'An endless orb runner through five worlds, with double jumps, slides, power-ups and a shared leaderboard.',
        tags: ['Endless runner', 'Arcade'],
        colour: '#050b1a',
        accent: '#38bdf8',
        trailer: true,
        played: '',
    },
    {
        id: 'ludo-mela',
        url: 'https://ludo-mela.netlify.app/',
        host: 'ludo-mela.netlify.app',
        name: 'Ludo Mela',
        description:
            'Classic Ludo for 2–4 players on one phone: roll, race and capture, with a guided first game.',
        tags: ['Board game', '2–4 players'],
        colour: '#3b2a14',
        accent: '#f59e0b',
        trailer: false,
        played: '',
    },
];

export function findGame(id: string): Game | undefined {
    return GAMES.find((game) => game.id === id);
}

/** Small browser games, played in a frame on /games/<id>. Hosted elsewhere; nothing is sent to them. */
export interface Game {
    id: string;
    name: string;
    blurb: string;
    tags: string[];
    /** Where the game is played (framed on its page). */
    url: string;
    /** The game's own app icon. */
    icon: string;
    /** The game's theme colour: behind the icon and while the game loads. */
    color: string;
    /** YouTube id of the trailer; without one the card shows the icon on the theme colour. */
    trailer?: string;
    repo: string;
    /** The project page with the full story, if there is one. */
    details?: string;
    stores?: { label: string; href: string }[];
}

export const GAMES: Game[] = [
    {
        id: 'air-traffic-control',
        name: 'Air Traffic Control',
        blurb: 'Draw flight paths for three kinds of aircraft across varied airfields, avoid collisions and build a local career. Plays offline.',
        tags: ['Arcade', 'Android', 'Windows', 'Linux'],
        url: 'https://airtrafficcontrol.netlify.app/',
        icon: 'https://airtrafficcontrol.netlify.app/apple-touch-icon-airplane.png',
        color: '#254039',
        trailer: 'h434ZB-XRaw',
        repo: 'https://github.com/montasim/air-traffic-control',
        details: 'https://montasim.dev/projects/air-traffic-control',
        stores: [
            {
                label: 'Google Play',
                href: 'https://play.google.com/store/apps/details?id=dev.montasim.airtrafficcontrol',
            },
            { label: 'Microsoft Store', href: 'https://apps.microsoft.com/detail/9N5536ZQ2XZM' },
            { label: 'Snap Store', href: 'https://snapcraft.io/air-traffic-control' },
        ],
    },
    {
        id: 'bloop',
        name: 'Bloop',
        blurb: 'Roll a glowing wisp through 30 hand-built night-garden levels: switch colours, flip gravity, push crates and stomp beetles. Installs for offline play.',
        tags: ['Platformer', 'Physics', 'Browser'],
        url: 'https://playbloop.netlify.app/',
        icon: 'https://playbloop.netlify.app/apple-touch-icon-180x180.png',
        color: '#0a0d26',
        trailer: 'rYXNPmeEhzQ',
        repo: 'https://github.com/montasim/Bloop',
        details: 'https://montasim.dev/projects/bloop',
    },
    {
        id: 'orbline',
        name: 'Orbline',
        blurb: 'An endless orb runner through five worlds, with double jumps, slides, power-ups and a shared leaderboard. Installs for offline play.',
        tags: ['Endless runner', 'Arcade', 'Browser'],
        url: 'https://orbline.netlify.app/',
        icon: 'https://orbline.netlify.app/icons/apple-touch-icon.png',
        color: '#050b1a',
        trailer: 'De5E9FUy4V4',
        repo: 'https://github.com/montasim/orbline',
        details: 'https://montasim.dev/projects/orbline',
    },
    {
        id: 'ludo-mela',
        name: 'Ludo Mela',
        blurb: 'Classic Ludo for 2–4 players on one phone: roll, race and capture, with optional arrow shortcuts and a guided first game. Installs for offline play.',
        tags: ['Board game', 'Multiplayer', 'Browser'],
        url: 'https://ludo-mela.netlify.app/',
        icon: 'https://ludo-mela.netlify.app/icon-512.png',
        color: '#fbf6ee',
        repo: 'https://github.com/montasim/ludo-mela',
    },
];

export const gameById = (id: string) => GAMES.find((g) => g.id === id);

export type SharedLink = {
    id: string;
    title: string;
    tool: string;
    password: boolean;
    expiry: string;
    views: number;
    created: string;
    ended: boolean;
};

export type ShortLink = {
    short: string;
    site: string;
    title: string;
    clicks: string;
    left: string;
    created: string;
    ended: boolean;
};

export const SHARED_LINKS: SharedLink[] = [
    {
        id: 'r8Qe2',
        title: 'SQL for the report',
        tool: 'Share',
        password: false,
        expiry: 'Always',
        views: 12,
        created: 'Today',
        ended: false,
    },
    {
        id: 'p5Hd3',
        title: 'orders-api-response',
        tool: 'JSON formatter',
        password: false,
        expiry: '7 days',
        views: 3,
        created: 'Yesterday',
        ended: false,
    },
    {
        id: 't2Vb6',
        title: 'INV-0042 · Acme Ltd',
        tool: 'Invoice generator',
        password: true,
        expiry: '30 days',
        views: 1,
        created: 'Mon',
        ended: false,
    },
    {
        id: 'n4Wx7',
        title: 'Nginx config',
        tool: 'Share',
        password: false,
        expiry: '1 day',
        views: 3,
        created: '2 Dec',
        ended: true,
    },
];

export const SHORT_LINKS: ShortLink[] = [
    {
        short: 'devtoolsn.vercel.app/x7kp2m4q',
        site: 'example.com',
        title: 'How we cut build times',
        clicks: '128',
        left: '29 days',
        created: 'Today',
        ended: false,
    },
    {
        short: 'devtoolsn.vercel.app/q39abc7d',
        site: 'docs.google.com',
        title: 'Q4 planning doc',
        clicks: '12',
        left: '6 days',
        created: 'Yesterday',
        ended: false,
    },
    {
        short: 'devtoolsn.vercel.app/m2zt8hwe',
        site: 'github.com',
        title: 'acme/release-notes',
        clicks: '0',
        left: 'Always',
        created: 'Mon',
        ended: false,
    },
    {
        short: 'devtoolsn.vercel.app/a8np5rty',
        site: 'forms.gle',
        title: 'Team survey',
        clicks: '41',
        left: '—',
        created: '28 Nov',
        ended: true,
    },
];

export const sharedDetail = (link: SharedLink) =>
    link.ended ? `Ended · ${link.views} views` : `${link.views} views · ${link.expiry}`;

export const sharedHref = (id: string) =>
    `${typeof window === 'undefined' ? '' : window.location.origin}/s/${id}`;

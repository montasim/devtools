import { t } from '@/lib/language';

export type MapService = {
    name: string;
    image?: string;
    build?: boolean;
    ports: string[];
    dependsOn: { name: string; condition: string }[];
    startsAt: number;
};

const WAITS: Record<string, string> = {
    service_healthy: 'when healthy',
    service_completed_successfully: 'when finished',
};

const MOST_PORTS = 3;

const plain = (text: string) =>
    text.replace(/[&"<>#;`\\]/g, (sign) => `#${sign.codePointAt(0)};`).replace(/\s+/g, ' ');

const MOST_NODES = 150;

export function objectMap({
    nodes,
    arrows,
}: {
    nodes: { name: string; kind: string; about?: string }[];
    arrows: { from: number; to: number; about?: string }[];
}) {
    if (!nodes.length || nodes.length > MOST_NODES) return '';
    return [
        'flowchart LR',
        ...nodes.map(({ name, kind, about }, at) => {
            const lines = [plain(name), plain(kind), about ? plain(t(about)) : ''];
            return `  o${at}["${lines.filter(Boolean).join('<br/>')}"]`;
        }),
        ...arrows.map(
            ({ from, to, about }) => `  o${from} -->${about ? `|"${plain(about)}"|` : ''} o${to}`,
        ),
    ].join('\n');
}

export function serviceMap(services: MapService[]) {
    if (!services.length) return '';
    const idOf = new Map(services.map(({ name }, at) => [name, `s${at}`]));
    const nodes = services.map(({ name, image, build, ports, startsAt }) => {
        const more = ports.length > MOST_PORTS ? ' …' : '';
        const lines = [
            plain(name),
            image ? plain(image) : build ? t('built here') : '',
            ports.length ? plain(ports.slice(0, MOST_PORTS).join(', ')) + more : '',
            startsAt ? t('starts in step {{a}}', { a: startsAt }) : '',
        ];
        return `  ${idOf.get(name)}["${lines.filter(Boolean).join('<br/>')}"]`;
    });
    const arrows = services.flatMap(({ name, dependsOn }) =>
        dependsOn.flatMap((need) => {
            const from = idOf.get(need.name);
            const wait = WAITS[need.condition];
            return from ? [`  ${from} -->${wait ? `|"${t(wait)}"|` : ''} ${idOf.get(name)}`] : [];
        }),
    );
    return ['flowchart LR', ...nodes, ...arrows].join('\n');
}

console.assert(
    serviceMap([
        { name: 'db', image: 'postgres:17', ports: [], dependsOn: [], startsAt: 1 },
        {
            name: 'a"b',
            build: true,
            ports: ['80:80'],
            dependsOn: [
                { name: 'db', condition: 'service_healthy' },
                { name: 'gone', condition: '' },
            ],
            startsAt: 2,
        },
    ]).includes('s0 -->|"when healthy"| s1') &&
        serviceMap([{ name: 'a"b', ports: [], dependsOn: [], startsAt: 0 }]) ===
            'flowchart LR\n  s0["a#34;b"]',
    'arrows run from what starts first, and names can’t break the drawing',
);

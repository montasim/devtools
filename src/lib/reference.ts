import { CloudServerIcon, Globe02Icon, MagicWand01Icon } from '@hugeicons/core-free-icons';
import type { IconSvgElement } from '@hugeicons/react';

import DATA from '@/data/reference.json' with { type: 'json' };
import { foundIn, t } from '@/lib/language';
import { folded } from '@/lib/language-forms';
import { ART_HUES, type ArtRecipe } from '@/lib/tool-art';

export type TopicLabel = 'Free hosting' | 'Free domains' | 'Useful skills';

export type ReferenceEntry = {
    name: string;
    href: string;
    checked: string;
    cells: string[];
    ended?: boolean;
};

export type ReferenceTopic = {
    id: string;
    label: TopicLabel;
    detail: string;
    words: string[];
    columns: string[];
    commands?: boolean;
    entries: ReferenceEntry[];
};

export const TOPICS = DATA.topics as ReferenceTopic[];

export const ENTRY_TOTAL = TOPICS.reduce((sum, topic) => sum + topic.entries.length, 0);

const art = (scene: ArtRecipe['scene'], fx: string, a: string, hue: string): ArtRecipe => ({
    scene,
    fx,
    a,
    b: '',
    icon: '',
    hue,
});

export const TOPIC_LOOKS: Record<TopicLabel, { icon: IconSvgElement; art: ArtRecipe }> = {
    'Free hosting': { icon: CloudServerIcon, art: art('net', 'request', 'GET', ART_HUES.sky) },
    'Free domains': { icon: Globe02Icon, art: art('net', 'dns', 'DNS', ART_HUES.teal) },
    'Useful skills': {
        icon: MagicWand01Icon,
        art: art('code', 'markdown', 'MD', ART_HUES.violet),
    },
};

export const findTopic = (id: string) => TOPICS.find((topic) => topic.id === id);

export const entriesFor = (topic: ReferenceTopic, query: string) =>
    topic.entries.filter((entry) => foundIn(query, [entry.name, ...entry.cells]));

const DAY = new Intl.DateTimeFormat('en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
});

export const checkedOn = (date: string) => t(DAY.format(new Date(`${date}T00:00:00Z`)));

const names = (label: string) => [folded(label), folded(t(label))];

export function askedTopics(query: string) {
    const asked = folded(query.trim());
    return TOPICS.filter((topic) =>
        [...names(topic.label), ...topic.words].some((words) => asked.includes(words)),
    );
}

export type ReferenceHit = { topic: ReferenceTopic; entry?: ReferenceEntry };

export function referenceHits(query: string): ReferenceHit[] {
    const asked = folded(query.trim());
    if (asked.length < 3) return [];
    const lead = askedTopics(query);
    const starts = (name: string) =>
        name.startsWith(asked) || name.split(/[\s.]+/).some((word) => word.startsWith(asked));
    return [
        ...TOPICS.filter((topic) => !lead.includes(topic) && names(topic.label).some(starts)).map(
            (topic) => ({ topic }),
        ),
        ...TOPICS.flatMap((topic) =>
            topic.entries
                .filter((entry) => lead.includes(topic) || starts(folded(entry.name)))
                .map((entry) => ({ topic, entry })),
        ),
    ];
}

console.assert(
    askedTopics('free hosting')[0]?.id === 'free-hosting' &&
        askedTopics('free domain name')[0]?.id === 'free-domains' &&
        askedTopics('domain').length === 0 &&
        referenceHits('vercel')[0]?.entry?.name === 'Vercel' &&
        referenceHits('domain')[0]?.topic.id === 'free-domains' &&
        referenceHits('json').length === 0,
    'the reference is found by topic and by name',
);

import { dateLocale } from '@/lib/language';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import type { ShortLink } from '@/components/app-pages/link-data';
import { timeLeft } from '@/lib/short-links';
import { deviceStorage, followOtherTabs } from '@/stores/device-storage';

const NAME = 'devtools.short-links';

export type OwnedShortLink = {
    code: string;
    ownerToken: string;
    url: string;
    href: string;
    madeAt: string;
    expiresAt: string | null;
    clicks: number;
    days: number[];
    ended: boolean;
};

type Stat = { code: string; views: number; days: number[]; live: boolean };

type ShortLinksState = {
    links: OwnedShortLink[];
    add: (link: OwnedShortLink) => void;
    end: (code: string) => void;
    remove: (codes: string[]) => void;
    refresh: (stats: Stat[]) => void;
};

export const useShortLinks = create<ShortLinksState>()(
    persist(
        (set) => ({
            links: [],
            add: (link) => set((state) => ({ links: [link, ...state.links].slice(0, 200) })),
            end: (code) =>
                set((state) => ({
                    links: state.links.map((link) =>
                        link.code === code ? { ...link, ended: true } : link,
                    ),
                })),
            remove: (codes) =>
                set((state) => ({
                    links: state.links.filter((link) => !codes.includes(link.code)),
                })),
            refresh: (stats) =>
                set((state) => ({
                    links: state.links.map((link) => {
                        const stat = stats.find((one) => one.code === link.code);
                        return stat
                            ? { ...link, clicks: stat.views, days: stat.days, ended: !stat.live }
                            : link;
                    }),
                })),
        }),
        {
            name: NAME,
            storage: deviceStorage<Pick<ShortLinksState, 'links'>>(),
            partialize: (state) => ({ links: state.links }),
        },
    ),
);

followOtherTabs(NAME, useShortLinks.persist.rehydrate);

export function shortRow(link: OwnedShortLink): ShortLink {
    const to = new URL(link.href);
    const site = to.hostname.replace(/^www\./, '');
    const left = link.ended ? 'Ended' : timeLeft(link.expiresAt);
    return {
        short: link.url.replace(/^https?:\/\//, ''),
        site,
        title: to.pathname.length > 1 ? `${site}${to.pathname}` : site,
        clicks: String(link.clicks),
        left: left === 'Ended' ? '—' : left,
        created: new Date(link.madeAt).toLocaleDateString(dateLocale(), {
            day: 'numeric',
            month: 'short',
        }),
        ended: left === 'Ended',
    };
}

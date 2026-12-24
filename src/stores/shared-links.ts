import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import type { SharedLink } from '@/components/app-pages/link-data';
import { deviceStorage, followOtherTabs } from '@/stores/device-storage';

const NAME = 'devtools.shared-links';

export type OwnedLink = SharedLink & { ownerToken: string; url: string };

type SharedLinksState = {
    links: OwnedLink[];
    add: (link: OwnedLink) => void;
    end: (id: string) => void;
    remove: (ids: string[]) => void;
    refresh: (stats: { code: string; views: number; live: boolean }[]) => void;
};

export const useSharedLinks = create<SharedLinksState>()(
    persist(
        (set) => ({
            links: [],
            add: (link) => set((state) => ({ links: [link, ...state.links].slice(0, 200) })),
            end: (id) =>
                set((state) => ({
                    links: state.links.map((link) =>
                        link.id === id ? { ...link, ended: true } : link,
                    ),
                })),
            refresh: (stats) =>
                set((state) => ({
                    links: state.links.map((link) => {
                        const stat = stats.find((one) => one.code === link.id);
                        return stat ? { ...link, views: stat.views, ended: !stat.live } : link;
                    }),
                })),
            remove: (ids) =>
                set((state) => ({ links: state.links.filter((link) => !ids.includes(link.id)) })),
        }),
        {
            name: NAME,
            storage: deviceStorage<Pick<SharedLinksState, 'links'>>(),
            partialize: (state) => ({ links: state.links }),
        },
    ),
);

followOtherTabs(NAME, useSharedLinks.persist.rehydrate);

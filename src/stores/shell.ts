import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { deviceStorage, followOtherTabs } from '@/stores/device-storage';

const NAME = 'devtools.shell';

type ShellState = {
    collapsed: boolean;
    favouritesOpen: boolean;
    setCollapsed: (collapsed: boolean) => void;
    setFavouritesOpen: (open: boolean) => void;
};

export const useShellStore = create<ShellState>()(
    persist(
        (set) => ({
            collapsed: false,
            favouritesOpen: false,
            setCollapsed: (collapsed) => set({ collapsed }),
            setFavouritesOpen: (favouritesOpen) => set({ favouritesOpen }),
        }),
        {
            name: NAME,
            storage: deviceStorage<Pick<ShellState, 'collapsed' | 'favouritesOpen'>>(),
            partialize: (state) => ({
                collapsed: state.collapsed,
                favouritesOpen: state.favouritesOpen,
            }),
        },
    ),
);

followOtherTabs(NAME, useShellStore.persist.rehydrate);

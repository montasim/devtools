import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { deviceStorage, followOtherTabs } from '@/stores/device-storage';

const NAME = 'devtools.shell';

type ShellState = {
    collapsed: boolean;
    favouritesOpen: boolean;
    hiddenPanels: string[];
    togglePanel: (tool: string) => void;
    setCollapsed: (collapsed: boolean) => void;
    setFavouritesOpen: (open: boolean) => void;
};

export const useShellStore = create<ShellState>()(
    persist(
        (set) => ({
            collapsed: false,
            favouritesOpen: false,
            hiddenPanels: [],
            togglePanel: (tool) =>
                set((state) => ({
                    hiddenPanels: state.hiddenPanels.includes(tool)
                        ? state.hiddenPanels.filter((item) => item !== tool)
                        : [...state.hiddenPanels, tool],
                })),
            setCollapsed: (collapsed) => set({ collapsed }),
            setFavouritesOpen: (favouritesOpen) => set({ favouritesOpen }),
        }),
        {
            name: NAME,
            storage:
                deviceStorage<Pick<ShellState, 'collapsed' | 'favouritesOpen' | 'hiddenPanels'>>(),
            partialize: (state) => ({
                collapsed: state.collapsed,
                favouritesOpen: state.favouritesOpen,
                hiddenPanels: state.hiddenPanels,
            }),
        },
    ),
);

followOtherTabs(NAME, useShellStore.persist.rehydrate);

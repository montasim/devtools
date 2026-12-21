import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { deviceStorage, followOtherTabs } from '@/stores/device-storage';

const NAME = 'devtools.shell';

type ShellState = {
    collapsed: boolean;
    favouritesOpen: boolean;
    recentOpen: boolean;
    aiOpen: boolean;
    hiddenPanels: string[];
    recentTools: string[];
    visitTool: (tool: string) => void;
    togglePanel: (tool: string) => void;
    setCollapsed: (collapsed: boolean) => void;
    setFavouritesOpen: (open: boolean) => void;
    setRecentOpen: (open: boolean) => void;
    setAiOpen: (open: boolean) => void;
};

export const useShellStore = create<ShellState>()(
    persist(
        (set) => ({
            collapsed: false,
            favouritesOpen: false,
            recentOpen: true,
            aiOpen: false,
            hiddenPanels: [],
            recentTools: [],
            visitTool: (tool) =>
                set((state) =>
                    state.recentTools[0] === tool
                        ? state
                        : {
                              recentTools: [
                                  tool,
                                  ...state.recentTools.filter((item) => item !== tool),
                              ].slice(0, 10),
                          },
                ),
            togglePanel: (tool) =>
                set((state) => ({
                    hiddenPanels: state.hiddenPanels.includes(tool)
                        ? state.hiddenPanels.filter((item) => item !== tool)
                        : [...state.hiddenPanels, tool],
                })),
            setCollapsed: (collapsed) => set({ collapsed }),
            setFavouritesOpen: (favouritesOpen) => set({ favouritesOpen }),
            setRecentOpen: (recentOpen) => set({ recentOpen }),
            setAiOpen: (aiOpen) => set({ aiOpen }),
        }),
        {
            name: NAME,
            storage:
                deviceStorage<
                    Pick<
                        ShellState,
                        | 'collapsed'
                        | 'favouritesOpen'
                        | 'recentOpen'
                        | 'aiOpen'
                        | 'hiddenPanels'
                        | 'recentTools'
                    >
                >(),
            partialize: (state) => ({
                collapsed: state.collapsed,
                favouritesOpen: state.favouritesOpen,
                recentOpen: state.recentOpen,
                aiOpen: state.aiOpen,
                hiddenPanels: state.hiddenPanels,
                recentTools: state.recentTools,
            }),
        },
    ),
);

followOtherTabs(NAME, useShellStore.persist.rehydrate);

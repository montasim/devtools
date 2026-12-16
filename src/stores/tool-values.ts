import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { deviceStorage, followOtherTabs } from '@/stores/device-storage';

const NAME = 'devtools.tool-values';

export type ToolValue = string | number | boolean;

type ToolValuesState = {
    tools: Record<string, Record<string, ToolValue>>;
    set: (tool: string, key: string, value: ToolValue) => void;
    clear: () => void;
};

export const useToolValuesStore = create<ToolValuesState>()(
    persist(
        (set) => ({
            tools: {},
            set: (tool, key, value) =>
                set((state) => ({
                    tools: { ...state.tools, [tool]: { ...state.tools[tool], [key]: value } },
                })),
            clear: () => set({ tools: {} }),
        }),
        {
            name: NAME,
            storage: deviceStorage<Pick<ToolValuesState, 'tools'>>(),
            partialize: (state) => ({ tools: state.tools }),
        },
    ),
);

followOtherTabs(NAME, useToolValuesStore.persist.rehydrate);

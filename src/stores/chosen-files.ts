import { create } from 'zustand';

type ChosenFilesState = {
    files: Record<string, File[]>;
    readers: Record<string, boolean>;
    handed: { tool: string; files: File[] } | null;
    choose: (tool: string, files: File[]) => void;
    read: (tool: string) => void;
    hand: (tool: string, files: File[]) => void;
    take: (tool: string) => File[] | undefined;
};

export const useChosenFiles = create<ChosenFilesState>()((set, get) => ({
    files: {},
    readers: {},
    handed: null,
    read: (tool) =>
        set((state) =>
            state.readers[tool] ? state : { readers: { ...state.readers, [tool]: true } },
        ),
    choose: (tool, files) => set((state) => ({ files: { ...state.files, [tool]: files } })),
    hand: (tool, files) => set({ handed: { tool, files } }),
    take: (tool) => {
        const handed = get().handed;
        if (handed?.tool !== tool) return undefined;
        set({ handed: null });
        return handed.files;
    },
}));

import { create } from 'zustand';

type ChosenFilesState = {
    files: Record<string, File[]>;
    readers: Record<string, boolean>;
    choose: (tool: string, files: File[]) => void;
    read: (tool: string) => void;
};

export const useChosenFiles = create<ChosenFilesState>()((set) => ({
    files: {},
    readers: {},
    read: (tool) =>
        set((state) =>
            state.readers[tool] ? state : { readers: { ...state.readers, [tool]: true } },
        ),
    choose: (tool, files) => set((state) => ({ files: { ...state.files, [tool]: files } })),
}));

import { create } from 'zustand';

export type TakeKind = 'audio' | 'video' | 'photo';

export type Take = {
    name: string;
    file: string;
    kind: TakeKind;
    blob: Blob;
    url: string;
    seconds: number;
    detail: string;
};

type RecordingsState = {
    takes: Record<string, Take[]>;
    add: (tool: string, take: Take) => void;
    remove: (tool: string, name: string) => void;
};

export const useRecordings = create<RecordingsState>()((set) => ({
    takes: {},
    add: (tool, take) =>
        set((state) => ({
            takes: { ...state.takes, [tool]: [take, ...(state.takes[tool] ?? [])] },
        })),
    remove: (tool, name) =>
        set((state) => {
            const gone = state.takes[tool]?.find((take) => take.name === name);
            if (gone) URL.revokeObjectURL(gone.url);
            return {
                takes: {
                    ...state.takes,
                    [tool]: (state.takes[tool] ?? []).filter((take) => take.name !== name),
                },
            };
        }),
}));

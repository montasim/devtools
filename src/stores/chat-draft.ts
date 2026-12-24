import { create } from 'zustand';

type ChatDraftState = {
    draft: string;
    hand: (text: string) => void;
    take: () => string;
};

export const useChatDraft = create<ChatDraftState>()((set, get) => ({
    draft: '',
    hand: (draft) => set({ draft }),
    take: () => {
        const { draft } = get();
        if (draft) set({ draft: '' });
        return draft;
    },
}));

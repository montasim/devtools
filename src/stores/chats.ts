import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { deviceStorage, followOtherTabs } from '@/stores/device-storage';

const NAME = 'devtools.chats';
const MAX_CHATS = 50;
const MAX_MESSAGES = 100;

export type StoredMessage = {
    id: string;
    text: string;
    files: { id: string; label: string; image: boolean }[];
    time: string;
    hits: string[];
};

type ChatsState = {
    started: string[];
    threads: Record<string, StoredMessage[]>;
    add: (chat: string, message: StoredMessage, fresh: boolean) => void;
    remove: (chat: string) => void;
};

export const useChatsStore = create<ChatsState>()(
    persist(
        (set) => ({
            started: [],
            threads: {},
            add: (chat, message, fresh) =>
                set((state) => ({
                    started: fresh
                        ? [chat, ...state.started.filter((item) => item !== chat)].slice(
                              0,
                              MAX_CHATS,
                          )
                        : state.started,
                    threads: {
                        ...state.threads,
                        [chat]: [...(state.threads[chat] ?? []), message].slice(-MAX_MESSAGES),
                    },
                })),
            remove: (chat) =>
                set((state) => ({
                    started: state.started.filter((item) => item !== chat),
                    threads: Object.fromEntries(
                        Object.entries(state.threads).filter(([key]) => key !== chat),
                    ),
                })),
        }),
        {
            name: NAME,
            storage: deviceStorage<Pick<ChatsState, 'started' | 'threads'>>(),
            partialize: (state) => ({ started: state.started, threads: state.threads }),
        },
    ),
);

followOtherTabs(NAME, useChatsStore.persist.rehydrate);

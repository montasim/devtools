import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { deviceStorage, followOtherTabs } from '@/stores/device-storage';
import { useSettingsStore } from '@/stores/settings';

const NAME = 'devtools.chats';
const MAX_CHATS = 50;
const MAX_MESSAGES = 100;
const CLEARED = 'Storage: Chats';

function forgetCleared() {
    const { changes } = useSettingsStore.getState();
    if (!(CLEARED in changes)) return;
    useSettingsStore.setState({
        changes: Object.fromEntries(Object.entries(changes).filter(([key]) => key !== CLEARED)),
    });
}

export type StoredMessage = {
    id: string;
    text: string;
    files: { id: string; label: string; image: boolean }[];
    time: string;
    hits: string[];
    at?: number;
    chosen?: string;
    offer?: boolean;
    reused?: 'result' | 'sent';
    trace?: MessageTrace;
};

export type MessageTrace = {
    ms: number;
    by: 'words' | 'meaning' | 'chosen' | 'online';
    scores: { id: string; score: number }[];
    learnt?: string;
    learning: boolean;
    meant?: {
        key: string;
        label: string;
        words: string;
        value: string | number | boolean;
        shown: string;
        score?: number;
    }[];
};

type ChatsState = {
    started: string[];
    threads: Record<string, StoredMessage[]>;
    renamed: Record<string, string>;
    hidden: string[];
    rename: (chat: string, title: string) => void;
    hide: (chat: string) => void;
    add: (chat: string, message: StoredMessage, fresh: boolean) => void;
    remove: (chat: string) => void;
    clear: () => void;
};

export const useChatsStore = create<ChatsState>()(
    persist(
        (set) => ({
            started: [],
            threads: {},
            renamed: {},
            hidden: [],
            rename: (chat, title) =>
                set((state) => ({ renamed: { ...state.renamed, [chat]: title } })),
            hide: (chat) =>
                set((state) => ({
                    hidden: [...state.hidden.filter((item) => item !== chat), chat],
                    threads: Object.fromEntries(
                        Object.entries(state.threads).filter(([key]) => key !== chat),
                    ),
                })),
            add: (chat, message, fresh) => {
                if (fresh) forgetCleared();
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
                }));
            },
            clear: () => set({ started: [], threads: {}, renamed: {} }),
            remove: (chat) =>
                set((state) => ({
                    renamed: Object.fromEntries(
                        Object.entries(state.renamed).filter(([key]) => key !== chat),
                    ),
                    started: state.started.filter((item) => item !== chat),
                    threads: Object.fromEntries(
                        Object.entries(state.threads).filter(([key]) => key !== chat),
                    ),
                })),
        }),
        {
            name: NAME,
            storage:
                deviceStorage<Pick<ChatsState, 'started' | 'threads' | 'renamed' | 'hidden'>>(),
            partialize: (state) => ({
                started: state.started,
                threads: state.threads,
                renamed: state.renamed,
                hidden: state.hidden,
            }),
        },
    ),
);

followOtherTabs(NAME, useChatsStore.persist.rehydrate);

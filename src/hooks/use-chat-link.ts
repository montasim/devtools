import { createContext, useContext } from 'react';

import type { ChatResult } from '@/lib/chat-media';

export type ChatLink = {
    changes: number;
    bar?: string;
    onBack: () => void;
    onSend: () => void;
    onResult?: (result: ChatResult) => void;
    closable?: boolean;
    file?: { name: string; detail?: string };
};

export const ChatLinkContext = createContext<ChatLink | null>(null);

export function useChatLink() {
    return useContext(ChatLinkContext);
}

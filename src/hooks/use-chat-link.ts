import { createContext, useContext } from 'react';

export type ChatLink = {
    changes: number;
    bar?: string;
    onBack: () => void;
    onSend: () => void;
    closable?: boolean;
    file?: { name: string; detail?: string };
};

export const ChatLinkContext = createContext<ChatLink | null>(null);

export function useChatLink() {
    return useContext(ChatLinkContext);
}

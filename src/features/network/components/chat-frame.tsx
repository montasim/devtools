import type { ReactNode } from 'react';

/** A network result in the AI Workspace chat: the card's frame, scrolling past 24rem. */
export const ChatFrame = ({ children }: { children: ReactNode }) => (
    <div className="chat-view max-h-96 overflow-auto rounded-lg border border-slate-200 bg-white text-slate-900 dark:border-white/10 dark:bg-zinc-900 dark:text-white">
        {children}
    </div>
);

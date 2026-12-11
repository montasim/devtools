import { ChatFrame } from '@/features/ai/workspace/chat-views/data-frame';
import type { ChatViewProps } from '@/features/ai/workspace/chat-views/types';

import { WHO, type explain, type Who } from '../chmod';
import { ValueRows, type ValueRow } from './kit';

export const WHO_LABEL: Record<Who, string> = { owner: 'Owner', group: 'Group', others: 'Others' };

/** A mode written every way, who can do what, and what to watch out for. */
export const chmodRows = (e: ReturnType<typeof explain>): ValueRow[] => [
    { label: 'Octal', value: e.octal, current: true },
    { label: 'Symbolic', value: e.symbolic },
    { label: 'Command', value: e.command },
    { label: 'With letters', value: e.commandSymbolic },
    ...WHO.map((w) => ({ label: WHO_LABEL[w], value: `Can ${e.meaning[w]}`, plain: true })),
    ...(e.warnings.length
        ? [{ label: 'Watch out', value: e.warnings.join(' '), plain: true }]
        : []),
];

/** The AI Workspace chat's view of a chmod mode, the same rows as its page. */
export default function ChmodChatView({ data }: ChatViewProps<ReturnType<typeof explain>>) {
    return (
        <ChatFrame>
            <ValueRows rows={chmodRows(data)} />
        </ChatFrame>
    );
}

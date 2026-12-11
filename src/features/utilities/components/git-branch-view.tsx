import { ChatFrame } from '@/features/ai/workspace/chat-views/data-frame';
import type { ChatViewProps } from '@/features/ai/workspace/chat-views/types';

import type { branchCommands } from '../branch';
import { ValueRows, type ValueRow } from './kit';

/** The branch name and the git commands that create and publish it. */
export const branchRows = (
    name: string,
    commands: ReturnType<typeof branchCommands>,
): ValueRow[] => [
    { label: 'Branch name', value: name, current: true },
    { label: 'Create and switch', value: commands.switch },
    { label: 'Older Git', value: commands.checkout },
    { label: 'Publish', value: commands.push },
];

/** The AI Workspace chat's view of a branch name, the same rows as its page. */
export default function GitBranchChatView({
    data,
}: ChatViewProps<{ output: string; commands: ReturnType<typeof branchCommands> }>) {
    return (
        <ChatFrame>
            <ValueRows rows={branchRows(data.output, data.commands)} />
        </ChatFrame>
    );
}

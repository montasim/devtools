import { ChatFrame } from '@/features/ai/workspace/chat-views/data-frame';
import type { ChatViewProps } from '@/features/ai/workspace/chat-views/types';

import type { countTokens } from '../token-count';
import { ValueRows } from './kit';

type Counted = Awaited<ReturnType<typeof countTokens>>;

/** The count, the context it uses, and other model families' estimates. */
export const tokenCards = (data: Counted) => [
    { label: 'Input tokens · o200k_base', text: data.inputTokens.toLocaleString() },
    { label: 'Expected output tokens', text: data.expectedOutput.toLocaleString() },
    {
        label: 'Context used',
        text: data.contextUsedPercent + '% of ' + data.context.toLocaleString(),
    },
    { label: 'Claude · estimate', text: data.estimates.claude.toLocaleString() },
    { label: 'Gemini · estimate', text: data.estimates.gemini.toLocaleString() },
    { label: 'Llama · estimate', text: data.estimates.llama.toLocaleString() },
];

/** The AI Workspace chat's view of a token count, the same rows as its page. */
export default function TokenChatView({ data }: ChatViewProps<Counted>) {
    return (
        <ChatFrame>
            <ValueRows rows={tokenCards(data).map(({ label, text }) => ({ label, value: text }))} />
        </ChatFrame>
    );
}

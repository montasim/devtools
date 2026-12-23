import { useEffect } from 'react';

import { useChatLink } from '@/hooks/use-chat-link';
import type { ChatResult } from '@/lib/chat-media';

export function useChatResult(result: ChatResult) {
    const onResult = useChatLink()?.onResult;
    useEffect(() => onResult?.(result));
}

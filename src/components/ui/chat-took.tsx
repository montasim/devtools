import { useState } from 'react';

import { tookTime } from '@/lib/chat-request';

export function ChatTook({ since }: { since: number }) {
    const [took] = useState(() => performance.now() - since);
    return <span className="text-xs text-muted-foreground tabular-nums">{tookTime(took)}</span>;
}

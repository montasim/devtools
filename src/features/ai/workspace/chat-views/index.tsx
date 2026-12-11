import { Suspense } from 'react';

import type { TaskId } from '@/features/json/tasks/registry';

import { VIEWS as DATA } from './data';
import { VIEWS as DESIGN } from './design';
import { VIEWS as NETWORK } from './network';
import { VIEWS as SECURITY } from './security';
import type { ChatViewProps, ChatViews } from './types';

export type { ChatViewProps } from './types';

// One file per area, so the tools' views are added side by side without touching each other
const CHAT_VIEWS: ChatViews = { ...NETWORK, ...DESIGN, ...SECURITY, ...DATA };

export const hasChatView = (task: TaskId | undefined) => Boolean(task && CHAT_VIEWS[task]);

/** The task's own result view, while its code loads a skeleton of its size. */
export function TaskChatView({ task, data, input }: ChatViewProps & { task: TaskId }) {
    const View = CHAT_VIEWS[task];
    if (!View) return null;
    return (
        <Suspense fallback={<span className="sk block h-40 w-full rounded-lg" />}>
            <View data={data as never} input={input} />
        </Suspense>
    );
}

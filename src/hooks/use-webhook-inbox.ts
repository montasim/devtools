import { useEffect, useState } from 'react';

import { problemOf } from '@/hooks/use-tool-run';
import { NO_VALUES } from '@/hooks/use-net-run';
import { quietly, useToolValuesStore } from '@/stores/tool-values';
import { callNet, type NetJob, type WebhookInbox } from '@/tools/dev-net/caller';

const ID = 'webhook-inbox';
const POLL_MS = 3000;

export function useWebhookInbox() {
    const id = useToolValuesStore((store) => String((store.tools[ID] ?? NO_VALUES).id ?? ''));
    const [inbox, setInbox] = useState<WebhookInbox>();
    const [problem, setProblem] = useState<ReturnType<typeof problemOf>>();
    const [making, setMaking] = useState(false);
    const remember = (next: string) => useToolValuesStore.getState().set(ID, 'id', next);
    useEffect(() => {
        if (!id) return;
        const controller = new AbortController();
        const look = () => {
            if (document.hidden) return;
            callNet<'webhook-list'>({ kind: 'webhook-list', id }, controller.signal).then(
                (next) => {
                    if (controller.signal.aborted) return;
                    setInbox(next);
                    setProblem(undefined);
                },
                (error: unknown) => {
                    if (controller.signal.aborted) return;
                    const found = problemOf(error);
                    setProblem(found);
                    if (found.title === 'This inbox is gone') {
                        setInbox(undefined);
                        quietly(() => remember(''));
                    }
                },
            );
        };
        const first = setTimeout(look, 0);
        const timer = setInterval(look, POLL_MS);
        document.addEventListener('visibilitychange', look);
        return () => {
            controller.abort();
            clearTimeout(first);
            clearInterval(timer);
            document.removeEventListener('visibilitychange', look);
        };
    }, [id]);
    const ask = (job: Extract<NetJob, { kind: 'webhook-new' | 'webhook-clear' }>) => {
        setMaking(true);
        setProblem(undefined);
        callNet<'webhook-new' | 'webhook-clear'>(job, new AbortController().signal)
            .then(
                (next) => {
                    setInbox(next);
                    remember(next.id);
                },
                (error: unknown) => setProblem(problemOf(error)),
            )
            .finally(() => setMaking(false));
    };
    return {
        inbox: inbox && inbox.id === id ? inbox : undefined,
        loading: Boolean(id) && inbox?.id !== id && !problem,
        making,
        problem,
        create: () => ask({ kind: 'webhook-new' }),
        clear: () => ask({ kind: 'webhook-clear', id }),
    };
}

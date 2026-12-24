import { loadJq } from 'jq-wasm';

import { runOn } from '@/lib/jq';

let loading = loadJq();

self.addEventListener(
    'message',
    async ({
        data,
    }: MessageEvent<{ id: number; input: string; filter: string; flags: string[] }>) => {
        const jq = await loading;
        self.postMessage({ id: data.id, ready: true });
        const answer = runOn(jq, data.input, data.filter, data.flags);
        if (answer.broken) loading = loadJq();
        self.postMessage({ id: data.id, ...answer });
    },
);

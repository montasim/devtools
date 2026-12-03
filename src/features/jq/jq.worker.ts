/// <reference lib="webworker" />
/* The jq page's worker: loads jq once and runs each filter it is sent. The page stops it on a timeout. */
import { loadJq } from 'jq-wasm';

import { JQ_ABORTED, runOn, type JqFlag } from './jq';

let jq = loadJq();

self.onmessage = async (
    e: MessageEvent<{ id: number; input: string; filter: string; flags: JqFlag[] }>,
) => {
    const { id, input, filter, flags } = e.data;
    try {
        const result = runOn(await jq, input, filter, flags);
        if (result.exitCode === JQ_ABORTED) jq = loadJq();
        self.postMessage({ id, result });
    } catch (err) {
        self.postMessage({ id, error: (err as Error).message });
    }
};

/**
 * Runs one Regex tester function (utilities/regex-work.ts) for the AI workspace off the main
 * thread: the caller terminates this worker when a pattern runs past the time limit, as Node's vm
 * timeout does for the API. The endpoint around it runs on the main thread, as in the API.
 */
import { REGEX_WORK, type RegexWorkName } from '@/features/utilities/regex-work';

self.onmessage = ({ data }: MessageEvent<{ name: RegexWorkName; args: unknown[] }>) => {
    try {
        const work = REGEX_WORK[data.name] as (...a: unknown[]) => unknown;
        self.postMessage({ value: work(...data.args) });
    } catch (cause) {
        self.postMessage({ error: (cause as Error).message });
    }
};
self.postMessage('ready');

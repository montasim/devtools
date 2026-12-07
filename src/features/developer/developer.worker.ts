import { runDeveloper, type DeveloperOptions } from './engine';
import type { DeveloperSlug } from './specs';

self.onmessage = ({
    data,
}: MessageEvent<{ slug: DeveloperSlug; input: string; options: DeveloperOptions }>) => {
    try {
        self.postMessage({ result: runDeveloper(data.slug, data.input, data.options) });
    } catch (cause) {
        self.postMessage({ error: (cause as Error).message });
    }
};

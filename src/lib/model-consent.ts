export type ModelNeed = {
    id: string;
    name: string;
    size: string;
    languages?: string[];
    present: () => Promise<boolean>;
};

export type ModelFallback = { label: string; values: Record<string, string> };

const KEY = 'devtools.models-allowed';

function readAllowed(): string[] {
    try {
        const list: unknown = JSON.parse(globalThis.localStorage?.getItem(KEY) ?? '[]');
        return Array.isArray(list) ? list.filter((item) => typeof item === 'string') : [];
    } catch {
        return [];
    }
}

export function allowModels(ids: string[]) {
    const next = [...new Set([...readAllowed(), ...ids])];
    globalThis.localStorage?.setItem(KEY, JSON.stringify(next));
}

export function forgetModels(ids?: string[]) {
    if (!ids) {
        globalThis.localStorage?.removeItem(KEY);
        return;
    }
    const gone = (id: string) => ids.some((one) => id === one || id.startsWith(`${one}-`));
    globalThis.localStorage?.setItem(KEY, JSON.stringify(readAllowed().filter((id) => !gone(id))));
}

export async function missingModels(needs: ModelNeed[], given = readAllowed()) {
    const allowed = new Set(given);
    const missing: ModelNeed[] = [];
    for (const need of needs)
        if (!allowed.has(need.id) && !(await need.present().catch(() => false))) missing.push(need);
    return missing;
}

export async function inModelCache(path: string) {
    try {
        const cache = await caches.open('transformers-cache');
        const keys = await cache.keys();
        return keys.some((request) => request.url.includes(path) && request.url.endsWith('.onnx'));
    } catch {
        return false;
    }
}

export function consentText(needs: ModelNeed[]) {
    const one = needs.length === 1;
    return {
        title: one
            ? `Download the ${needs[0]?.name ?? 'model'}?`
            : `Download ${needs.length} models?`,
        detail: `${one ? 'It is' : 'They are'} downloaded once and kept on this device for next time. Your text and files never leave the device.`,
    };
}

console.assert(
    consentText([{ id: 'a', name: 'meaning model', size: '23 MB', present: async () => true }])
        .title === 'Download the meaning model?',
    'one model is named',
);

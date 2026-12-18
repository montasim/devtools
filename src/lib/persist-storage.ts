export type Kept = 'yes' | 'no' | 'unsupported' | 'unknown';

const storage = () => (typeof navigator === 'undefined' ? undefined : navigator.storage);

export async function keptState(): Promise<Kept> {
    const persisted = storage()?.persisted;
    if (!persisted) return 'unsupported';
    return (await persisted.call(storage()).catch(() => false)) ? 'yes' : 'no';
}

export async function askToKeep(): Promise<Kept> {
    const persist = storage()?.persist;
    if (!persist) return 'unsupported';
    if ((await keptState()) === 'yes') return 'yes';
    return (await persist.call(storage()).catch(() => false)) ? 'yes' : 'no';
}

export function keptText(kept: Kept) {
    if (kept === 'yes')
        return 'The browser agreed: it won’t clear your Library and models on its own.';
    if (kept === 'no')
        return 'The browser hasn’t agreed yet, so it may still clear data when space runs low.';
    if (kept === 'unsupported') return 'This browser can’t be asked to keep data.';
    return undefined;
}

console.assert(
    keptText('unknown') === undefined && Boolean(keptText('yes')),
    'the answer is shown once it is known',
);

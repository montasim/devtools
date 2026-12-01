import { createJSONStorage, type PersistStorage } from 'zustand/middleware';

/**
 * Safe localStorage access for the zustand stores (private mode, blocked storage and SSR all fall
 * back quietly). Keys are namespaced so the app never collides with other code on the same origin.
 */
const PREFIX = 'devtools:';

const local = (): Storage | null => {
    try {
        return typeof window === 'undefined' ? null : window.localStorage;
    } catch {
        return null;
    }
};

/** One stored value from before the stores existed (JSON under `devtools:<key>`), or undefined. */
export function readLegacy<T>(key: string): T | undefined {
    try {
        const raw = local()?.getItem(PREFIX + key);
        return raw == null ? undefined : (JSON.parse(raw) as T);
    } catch {
        return undefined;
    }
}

/** Every legacy key that starts with `prefix` (without the namespace). */
export function legacyKeys(prefix: string): string[] {
    const ls = local();
    if (!ls) return [];
    const out: string[] = [];
    for (let i = 0; i < ls.length; i++) {
        const k = ls.key(i) ?? '';
        if (k.startsWith(PREFIX + prefix)) out.push(k.slice(PREFIX.length));
    }
    return out;
}

/**
 * Storage for zustand's `persist`. The first time a store loads, `migrate` can rebuild its state
 * from the keys the app used before; once the store has saved itself, those old keys are removed.
 */
export function deviceStorage<S>(
    migrate?: () => { state: S; keys: string[] } | null,
): PersistStorage<S> | undefined {
    let pending: string[] = [];
    return createJSONStorage<S>(() => ({
        getItem: (name) => {
            const ls = local();
            if (!ls) return null;
            try {
                const raw = ls.getItem(PREFIX + name);
                if (raw != null) return raw;
                const old = migrate?.();
                if (!old) return null;
                pending = old.keys;
                return JSON.stringify({ state: old.state, version: 0 });
            } catch {
                return null;
            }
        },
        setItem: (name, value) => {
            const ls = local();
            if (!ls) return;
            try {
                ls.setItem(PREFIX + name, value);
                // Saved in the new place: the old keys are no longer needed
                for (const k of pending) ls.removeItem(PREFIX + k);
                pending = [];
            } catch {
                /* storage full or blocked — the app keeps working in memory */
            }
        },
        removeItem: (name) => {
            try {
                local()?.removeItem(PREFIX + name);
            } catch {
                /* ignore */
            }
        },
    }));
}

/** Bytes this app uses in localStorage (UTF-16, so ×2). */
export function storageUsage(): number {
    const ls = local();
    if (!ls) return 0;
    let n = 0;
    try {
        for (let i = 0; i < ls.length; i++) {
            const k = ls.key(i) ?? '';
            if (k.startsWith(PREFIX)) n += (k.length + (ls.getItem(k) ?? '').length) * 2;
        }
    } catch {
        /* ignore */
    }
    return n;
}

/**
 * Keep a saved store the same in every open tab: when another tab saves it, load that version.
 * (Each tab keeps the whole store and saves all of it, so without this an older tab would write
 * back what it had and undo the other tab's work.)
 */
export function syncAcrossTabs(name: string, rehydrate: () => unknown) {
    if (typeof window === 'undefined') return;
    window.addEventListener('storage', (e) => {
        if (e.key === PREFIX + name) void rehydrate();
    });
}

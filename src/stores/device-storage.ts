import { createJSONStorage } from 'zustand/middleware';

function read(name: string) {
    try {
        return localStorage.getItem(name);
    } catch {
        return null;
    }
}

export function deviceStorage<S>(legacy: () => S | null = () => null) {
    return createJSONStorage<S>(() => ({
        getItem: (name) => {
            const saved = read(name);
            if (saved !== null) return saved;
            const state = legacy();
            return state === null ? null : JSON.stringify({ state, version: 0 });
        },
        setItem: (name, value) => {
            try {
                localStorage.setItem(name, value);
            } catch {
                return;
            }
        },
        removeItem: (name) => localStorage.removeItem(name),
    }));
}

export function legacyItem(name: string) {
    return read(name);
}

export function followOtherTabs(name: string, rehydrate: () => unknown) {
    if (typeof window === 'undefined') return;
    window.addEventListener('storage', (event) => {
        if (event.key === name) void rehydrate();
    });
}

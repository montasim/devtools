/**
 * Safe localStorage access (private mode, blocked storage and SSR all fall back quietly).
 * Keys are namespaced so the app never collides with other code on the same origin.
 */
const PREFIX = 'devtools:';

export const storage = {
    get<T>(key: string, fallback: T): T {
        if (typeof window === 'undefined') return fallback;
        try {
            const raw = window.localStorage.getItem(PREFIX + key);
            return raw == null ? fallback : (JSON.parse(raw) as T);
        } catch {
            return fallback;
        }
    },
    set<T>(key: string, value: T): void {
        if (typeof window === 'undefined') return;
        try {
            window.localStorage.setItem(PREFIX + key, JSON.stringify(value));
            window.dispatchEvent(new CustomEvent('devtools-storage', { detail: key }));
        } catch {
            /* storage full or blocked — the app keeps working in memory */
        }
    },
    /** Bytes this app uses in localStorage (UTF-16, so ×2). */
    usage(): number {
        if (typeof window === 'undefined') return 0;
        let n = 0;
        try {
            for (let i = 0; i < window.localStorage.length; i++) {
                const k = window.localStorage.key(i) ?? '';
                if (k.startsWith(PREFIX))
                    n += (k.length + (window.localStorage.getItem(k) ?? '').length) * 2;
            }
        } catch {
            /* ignore */
        }
        return n;
    },
};

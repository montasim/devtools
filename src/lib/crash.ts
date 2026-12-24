const RELOADED = 'devtools.reloaded-at';
const PAUSE = 60_000;

export const missingFile = (error: unknown) =>
    error instanceof Error &&
    /dynamically imported module|importing a module script failed|unable to preload css/i.test(
        error.message,
    );

export function justReloaded(now = Date.now()) {
    try {
        return now - Number(sessionStorage.getItem(RELOADED) ?? 0) < PAUSE;
    } catch {
        return true;
    }
}

export function reloadOnce(now = Date.now()) {
    try {
        if (justReloaded(now)) return false;
        sessionStorage.setItem(RELOADED, String(now));
    } catch {
        return false;
    }
    window.location.reload();
    return true;
}

export function crashLines(error: unknown) {
    const what = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
    return typeof window === 'undefined'
        ? [what.slice(0, 400)]
        : [what.slice(0, 400), `${window.location.pathname} · ${navigator.userAgent}`];
}

console.assert(
    missingFile(new TypeError('Failed to fetch dynamically imported module: /a.js')) &&
        !missingFile(new TypeError('x is undefined')),
    'only a page file that is gone counts as an update',
);

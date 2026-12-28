const NOT_FETCHED =
    /failed to fetch|networkerror|load failed|network error|err_network|fetching of the wasm failed|importing a module script failed|error loading dynamically imported|trying to load file|(?:forbidden|unauthorized) access to file/i;

const isOffline = () => globalThis.navigator?.onLine === false;

export const isDropped = (message: string) => NOT_FETCHED.test(message);

export const plainReason = (message: string, offline = isOffline()) => {
    if (!isDropped(message)) return message;
    return offline ? 'the internet connection dropped' : 'a file it needs couldn’t be downloaded';
};

export const plainAdvice = (message: string, offline = isOffline()) => {
    if (!isDropped(message)) return message;
    return offline
        ? 'The internet connection dropped. Check it and try again.'
        : 'A file this tool needs couldn’t be downloaded. Try again in a few minutes.';
};

const REFUSED =
    'no available backend found. ERR: [wasm] RuntimeError: Aborted(both async and sync fetching of the wasm failed)';

console.assert(
    plainAdvice(REFUSED, false).startsWith('A file') &&
        plainAdvice(REFUSED, true).startsWith('The internet') &&
        plainReason('Forbidden access to file: "x"', false).startsWith('a file') &&
        plainReason('Out of memory', true) === 'Out of memory',
    'a refused download is not called a lost connection',
);

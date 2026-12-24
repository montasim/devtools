const DROPPED = /failed to fetch|networkerror|load failed|network error|err_network/i;

export const isDropped = (message: string) => DROPPED.test(message);

export const plainReason = (message: string) =>
    isDropped(message) ? 'the internet connection dropped' : message;

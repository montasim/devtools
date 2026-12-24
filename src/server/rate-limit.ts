const windows = new Map<string, { count: number; resetAt: number }>();

export type RateLimit = { success: boolean; remaining: number; resetAt: number };

export function rateLimit(
    key: string,
    limit: number,
    windowMs: number,
    now = Date.now(),
): RateLimit {
    const entry = windows.get(key);
    if (!entry || now > entry.resetAt) {
        if (windows.size > 10_000)
            for (const [old, value] of windows) if (now > value.resetAt) windows.delete(old);
        windows.set(key, { count: 1, resetAt: now + windowMs });
        return { success: true, remaining: limit - 1, resetAt: now + windowMs };
    }
    if (entry.count >= limit) return { success: false, remaining: 0, resetAt: entry.resetAt };
    entry.count += 1;
    return { success: true, remaining: limit - entry.count, resetAt: entry.resetAt };
}

console.assert(
    [1, 2, 3].map(() => rateLimit('probe', 2, 1000, 0).success).join() === 'true,true,false',
    'the third call in a window is refused',
);

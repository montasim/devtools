export const HOOK_LIMITS = {
    hours: 24,
    requests: 50,
    bodyBytes: 64_000,
    perMinute: 120,
};

export const HOOK_LIMITS_TEXT = `Keeps the last ${HOOK_LIMITS.requests} requests, ${HOOK_LIMITS.bodyBytes / 1000} KB of body each, for ${HOOK_LIMITS.hours} hours`;

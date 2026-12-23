export const callerOf = (request: Request) =>
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'local';

export function sameSite(request: Request) {
    if (!request.headers.get('content-type')?.startsWith('application/json')) return false;
    const site = request.headers.get('sec-fetch-site');
    if (site) return site === 'same-origin';
    const origin = request.headers.get('origin');
    const host = request.headers.get('host');
    return Boolean(host) && [`http://${host}`, `https://${host}`].includes(origin ?? '');
}

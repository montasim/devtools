/*
 * A request as the API builder sends it (the page and its REST API): params added to the URL, and
 * a Content-Type for the body unless one is given.
 */

export const BODY_TYPES = [
    { value: 'json', label: 'JSON' },
    { value: 'text', label: 'Text' },
    { value: 'form', label: 'Form (urlencoded)' },
] as const;
export type BodyType = (typeof BODY_TYPES)[number]['value'];

/** The URL with the enabled params added to its query. */
export function withParams(url: string, params: [string, string][]) {
    if (!params.length) return url;
    const q = params.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&');
    return `${url}${url.includes('?') ? '&' : '?'}${q}`;
}

/** GET and HEAD send no body. */
export const sendsBody = (method: string, body: string) =>
    !!body && !['GET', 'HEAD'].includes(method);

/** The headers plus a Content-Type matching the body type, when there is a body and none is set. */
export function withContentType(
    headers: [string, string][],
    method: string,
    body: string,
    bodyType: BodyType,
): [string, string][] {
    if (!sendsBody(method, body) || headers.some(([k]) => k.toLowerCase() === 'content-type'))
        return headers;
    return [
        ...headers,
        [
            'Content-Type',
            bodyType === 'json'
                ? 'application/json'
                : bodyType === 'form'
                  ? 'application/x-www-form-urlencoded'
                  : 'text/plain',
        ],
    ];
}

/** Why a JSON body can't be sent, or ''. */
export function jsonBodyError(method: string, body: string, bodyType: BodyType) {
    if (!sendsBody(method, body) || bodyType !== 'json') return '';
    try {
        JSON.parse(body);
        return '';
    } catch (e) {
        return (e as Error).message;
    }
}

/*
 * CORS, judged the way a browser would: each thing the page asks for (origin, method, headers,
 * credentials) against what the server allows, plus the caching details that bite later.
 */

export interface CorsAsk {
    origin: string;
    method: string;
    /** Request headers the page would send, lower case. */
    headers: string[];
    credentials: boolean;
}
type Headers = [string, string][];

export interface CorsRow {
    label: string;
    /** What the page asks for ('' when it asks nothing). */
    asked: string;
    /** What the server's headers allow. */
    allowed: string;
    /** info: nothing to pass or fail. */
    level: 'good' | 'warn' | 'bad' | 'info';
    /** Why, only when it fails or warns. */
    note: string;
}

const SIMPLE_METHODS = ['GET', 'HEAD', 'POST'];
const SAFE_HEADERS = ['accept', 'accept-language', 'content-language', 'content-type'];

const get = (h: Headers, name: string) => h.find(([k]) => k.toLowerCase() === name)?.[1]?.trim();
const list = (v?: string) =>
    (v ?? '')
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean);

/** A preflight is sent for other methods, or headers beyond the safelisted ones. */
export function needsPreflight(ask: CorsAsk) {
    return (
        !SIMPLE_METHODS.includes(ask.method) || ask.headers.some((h) => !SAFE_HEADERS.includes(h))
    );
}

/** Why Access-Control-Allow-Origin fails this origin, or '' when it passes. */
function originProblem(acao: string | undefined, ask: CorsAsk) {
    if (!acao) return 'Missing: the browser hides the response from other origins.';
    if (acao === '*' && ask.credentials)
        return '“*” can’t be used with credentials: the server must echo the exact origin.';
    if (acao !== '*' && acao !== ask.origin) return 'Must be “*” or exactly the requesting origin.';
    return '';
}

export function judgeCors(ask: CorsAsk, preflight: Headers | null, actual: Headers | null) {
    const preflighted = needsPreflight(ask);
    const rows: CorsRow[] = [];
    const failure = !actual
        ? 'The request got no answer.'
        : preflighted && !preflight
          ? 'The preflight (OPTIONS) got no answer.'
          : '';
    if (failure) return { preflighted, allowed: false, failure, rows };
    const res = actual!;
    const pre = preflighted ? preflight! : null;

    // Origin: the preflight and the response must both allow it
    const acao = get(res, 'access-control-allow-origin');
    const preAcao = pre ? get(pre, 'access-control-allow-origin') : undefined;
    const originNote =
        (pre && originProblem(preAcao, ask) && `Preflight: ${originProblem(preAcao, ask)}`) ||
        originProblem(acao, ask);
    rows.push({
        label: 'Origin',
        asked: ask.origin,
        allowed:
            pre && preAcao !== acao ? `${preAcao ?? 'none'} / ${acao ?? 'none'}` : (acao ?? 'none'),
        level: originNote ? 'bad' : 'good',
        note: originNote,
    });

    const methods = pre ? list(get(pre, 'access-control-allow-methods')) : [];
    const simple = SIMPLE_METHODS.includes(ask.method);
    const methodOk =
        simple ||
        (methods.includes('*') && !ask.credentials) ||
        methods.includes(ask.method.toLowerCase());
    rows.push({
        label: 'Method',
        asked: ask.method,
        allowed: methods.length
            ? methods.join(', ').toUpperCase()
            : simple
              ? 'Any simple method'
              : 'none',
        level: methodOk ? 'good' : 'bad',
        note: methodOk ? '' : `Add ${ask.method} to Access-Control-Allow-Methods.`,
    });

    if (ask.headers.length || pre) {
        const allowedHeaders = pre ? list(get(pre, 'access-control-allow-headers')) : [];
        // “*” never covers Authorization, and means nothing with credentials
        const star = allowedHeaders.includes('*') && !ask.credentials;
        const missing = ask.headers.filter(
            (h) =>
                !SAFE_HEADERS.includes(h) &&
                !allowedHeaders.includes(h) &&
                !(star && h !== 'authorization'),
        );
        rows.push({
            label: 'Headers',
            asked: ask.headers.join(', '),
            allowed: allowedHeaders.join(', ') || (pre ? 'none' : 'Safelisted only'),
            level: missing.length ? 'bad' : 'good',
            note: missing.length
                ? `Not allowed: ${missing.join(', ')}. Add them to Access-Control-Allow-Headers.`
                : '',
        });
    }

    const acac = get(res, 'access-control-allow-credentials');
    const credOk =
        !ask.credentials ||
        (acac === 'true' && (!pre || get(pre, 'access-control-allow-credentials') === 'true'));
    rows.push({
        label: 'Credentials',
        asked: ask.credentials ? 'Cookies / auth' : '',
        allowed: acac === 'true' ? 'Yes' : 'No',
        level: ask.credentials ? (credOk ? 'good' : 'bad') : 'info',
        note: credOk
            ? ''
            : `Access-Control-Allow-Credentials: true is needed on ${pre ? 'the preflight and the response' : 'the response'}.`,
    });

    if (pre) {
        const age = get(pre, 'access-control-max-age');
        rows.push({
            label: 'Preflight cache',
            asked: '',
            allowed: age ? `${age} s` : 'not set',
            level: age ? 'good' : 'warn',
            note: age
                ? ''
                : 'Browsers then cache the preflight for 5 s: nearly every request pays for one.',
        });
    }

    const vary = get(res, 'vary');
    const varyWarn = !!acao && acao !== '*' && !list(vary).includes('origin');
    rows.push({
        label: 'Vary',
        asked: '',
        allowed: vary || 'not set',
        level: varyWarn ? 'warn' : 'info',
        note: varyWarn
            ? 'Add Origin: otherwise caches can serve one origin’s answer to another.'
            : '',
    });

    rows.push({
        label: 'Exposed headers',
        asked: '',
        allowed: list(get(res, 'access-control-expose-headers')).join(', ') || 'Safelisted only',
        level: 'info',
        note: '',
    });

    return { preflighted, allowed: !rows.some((r) => r.level === 'bad'), failure, rows };
}

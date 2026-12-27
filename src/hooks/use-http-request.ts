import { useRef, useState } from 'react';

import { useKeptSteps } from '@/hooks/use-kept-steps';
import { NO_VALUES } from '@/hooks/use-net-run';
import { parseCurl } from '@/lib/curl-request';
import { useToolValuesStore } from '@/stores/tool-values';
import {
    AUTH_TYPES,
    BODY_TYPES,
    HTTP_METHODS,
    pairsFrom,
    SEND_VIA,
    shownUrl,
    withoutSecretLines,
} from '@/tools/dev-net/http';

const ID = 'http-client';

export type HttpFields = Record<
    | 'method'
    | 'url'
    | 'params'
    | 'headers'
    | 'body'
    | 'bodyType'
    | 'authType'
    | 'authToken'
    | 'sendVia',
    string
>;

const CLEAN: Partial<Record<keyof HttpFields, (text: string) => string>> = {
    url: (text) => shownUrl(text, ''),
    params: withoutSecretLines,
    headers: withoutSecretLines,
    authToken: () => '',
};

export const withoutSecrets = (fields: HttpFields) => ({
    ...fields,
    authToken: '',
    url: shownUrl(fields.url, ''),
    params: withoutSecretLines(fields.params),
    headers: withoutSecretLines(fields.headers),
});

const oneOf = (list: readonly string[], value: unknown) =>
    list.find((item) => item === value) ?? list[0] ?? '';

export function useHttpRequest() {
    const saved = useToolValuesStore((store) => store.tools[ID] ?? NO_VALUES);
    const [typed, setTyped] = useState<Partial<HttpFields>>({});
    const latest = useRef(typed);
    const keep = (next: Partial<HttpFields>) => {
        latest.current = next;
        setTyped(next);
    };
    const note = useKeptSteps<Partial<HttpFields>>(ID, '$typed', ID, keep);
    const text = (key: keyof HttpFields) => {
        const kept = String(saved[key] ?? '');
        const full = typed[key];
        return full !== undefined && (CLEAN[key]?.(full) ?? full) === kept ? full : kept;
    };
    const set = (key: keyof HttpFields, value: string) => {
        const clean = CLEAN[key]?.(value) ?? value;
        if (value !== text(key)) note(latest.current, { ...latest.current, [key]: value });
        keep({ ...latest.current, [key]: value });
        if (key !== 'authToken') useToolValuesStore.getState().set(ID, key, clean);
    };
    const setUrl = (value: string) => {
        const curl = parseCurl(value);
        if (!curl) return set('url', value);
        const lines = curl.headers.filter(([name]) => name.toLowerCase() !== 'authorization');
        const signIn = curl.headers.find(([name]) => name.toLowerCase() === 'authorization')?.[1];
        const bearer = /^bearer\s+(.+)$/i.exec(signIn ?? '')?.[1];
        const kind = curl.headers.find(([name]) => name.toLowerCase() === 'content-type')?.[1];
        set('method', oneOf(HTTP_METHODS, curl.method));
        set('url', curl.url);
        set('params', '');
        set(
            'headers',
            [...lines, ...(signIn && !bearer ? [['Authorization', signIn]] : [])]
                .map(([name, held]) => `${name}: ${held}`)
                .join('\n'),
        );
        set('body', curl.body);
        set('bodyType', /json/i.test(kind ?? '') ? 'json' : 'text');
        if (curl.body && !kind) set('bodyType', 'form');
        set('authType', bearer ? 'bearer' : curl.basic ? 'basic' : 'none');
        set('authToken', bearer ?? curl.basic);
    };
    const fields: HttpFields = {
        method: oneOf(HTTP_METHODS, saved.method),
        url: text('url'),
        params: text('params'),
        headers: text('headers'),
        body: text('body'),
        bodyType: oneOf(BODY_TYPES, saved.bodyType),
        authType: oneOf(AUTH_TYPES, saved.authType),
        authToken: typed.authToken ?? '',
        sendVia: oneOf(SEND_VIA, saved.sendVia),
    };
    const shared = withoutSecrets(fields);
    return {
        fields,
        shared,
        hidden:
            Boolean(fields.authToken) ||
            (['url', 'params', 'headers'] as const).some((key) => fields[key] !== shared[key]),
        counts: {
            params: pairsFrom(fields.params).length,
            headers: pairsFrom(fields.headers).length,
        },
        set: (key: keyof HttpFields, value: string) =>
            key === 'url' ? setUrl(value) : set(key, value),
    };
}

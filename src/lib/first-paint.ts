import { createIsomorphicFn } from '@tanstack/react-start';
import { getRequest } from '@tanstack/react-start/server';

export const SIZE_COOKIE = 'devtools-size';

const KNOWN = /(?:^|;\s*)devtools-size=((?:phone|tablet|desktop)\.(?:phone|tablet|desktop))(?:;|$)/;

export const firstSizesFor = (agent: string, cookie: string) => {
    const known = KNOWN.exec(cookie)?.[1];
    if (known) return known;
    if (/iPad|Tablet/i.test(agent)) return 'tablet.tablet';
    if (/\bMobi/i.test(agent)) return 'phone.phone';
    return /Android/i.test(agent) ? 'tablet.tablet' : '';
};

export const firstSizes = createIsomorphicFn()
    .server(() => {
        const { headers } = getRequest();
        return firstSizesFor(headers.get('user-agent') ?? '', headers.get('cookie') ?? '');
    })
    .client(() => document.documentElement.dataset.device ?? '');

export const isZone = (zone: string) => {
    try {
        return Boolean(zone && new Intl.DateTimeFormat('en', { timeZone: zone }));
    } catch {
        return false;
    }
};

export const firstZoneFor = (cookie: string, place: string | null) => {
    const known =
        /(?:^|;\s*)devtools-zone=([\w%+-]+)/.exec(cookie)?.[1]?.replace(/%2F/gi, '/') ?? '';
    return [known, place ?? ''].find(isZone) ?? 'UTC';
};

export const firstZone = createIsomorphicFn()
    .server(() => {
        const { headers } = getRequest();
        return firstZoneFor(headers.get('cookie') ?? '', headers.get('x-vercel-ip-timezone'));
    })
    .client(() => document.documentElement.dataset.zone ?? 'UTC');

const asked = new WeakMap<Request, number>();

export const firstNow = createIsomorphicFn()
    .server(() => {
        const request = getRequest();
        const at = asked.get(request) ?? Date.now();
        asked.set(request, at);
        return at;
    })
    .client(() => Number(document.documentElement.dataset.now) || Date.now());

export const dayIn = (at: number, zone: string) =>
    new Date(at).toLocaleDateString('en-CA', { timeZone: zone });

export const LAYOUT_SCRIPT = `try{if(document.readyState==='loading')(function(){var d=document,h=d.documentElement,w=innerWidth,known=d.cookie.indexOf('devtools-size=')>-1;function put(k,v){d.cookie=k+'='+v+'; path=/; max-age=31536000; samesite=lax'}var z=Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC';function day(t){return new Date(+h.dataset.now).toLocaleDateString('en-CA',{timeZone:t})}var was=(h.dataset.device||'desktop.desktop').split('.');var shell=w<640?'phone':w<1024?'tablet':'desktop';var room=shell==='desktop'?w-248:w;var work=room<740?'phone':room<900?'tablet':'desktop';var off=shell!==was[0]||(!known&&work!==was[1]);var late=day(z)!==day(h.dataset.zone);put('devtools-zone',encodeURIComponent(z));if(off)put('${SIZE_COOKIE}',shell+'.'+work);var nav=performance.getEntriesByType('navigation')[0];if((off||late)&&d.cookie.indexOf('devtools-zone=')>-1&&nav&&nav.type!=='reload'){h.style.visibility='hidden';location.reload()}})()}catch(e){}`;

export const SAVED_SCRIPT = `try{var m=location.pathname.match(/^\\/tools\\/([^/]+)/);if(m){var v=(((JSON.parse(localStorage.getItem('devtools.tool-values')||'{}').state||{}).tools||{})[m[1]])||{};if(location.search||location.hash||Object.keys(v).some(function(k){return v[k]!==''&&v[k]!==undefined}))document.documentElement.dataset.saved=''}}catch(e){}`;

const PHONE = 'Mozilla/5.0 (Linux; Android 15) Chrome/140 Mobile Safari/537.36';

console.assert(
    firstSizesFor(PHONE, '') === 'phone.phone' &&
        firstSizesFor('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140', '') === '' &&
        firstSizesFor('Mozilla/5.0 (iPad; CPU OS 18_0) Mobile/15E148', '') === 'tablet.tablet' &&
        firstSizesFor(PHONE, 'a=1; devtools-size=desktop.tablet') === 'desktop.tablet' &&
        firstSizesFor(PHONE, 'devtools-size=<b>') === 'phone.phone',
    'the last known size wins, then the device',
);

console.assert(
    firstZoneFor('a=1; devtools-zone=Asia%2FDhaka', 'Europe/London') === 'Asia/Dhaka' &&
        firstZoneFor('devtools-zone=Nowhere', 'Europe/London') === 'Europe/London' &&
        firstZoneFor('', null) === 'UTC' &&
        dayIn(Date.UTC(2026, 0, 1, 20), 'Asia/Dhaka') === '2026-01-02',
    'the last known zone wins, then the place, then UTC',
);

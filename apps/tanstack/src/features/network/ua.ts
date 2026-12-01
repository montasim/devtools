/*
 * User agents: the old parser, with what it gets wrong put right. Chromium browsers run Blink (not
 * WebKit), and every Mac reports "10_15_7" whatever its macOS: that version is frozen, not real.
 */
import { parseUserAgent, type UserAgentInfo } from '@legacy/user-agent/utils/user-agent-parser';

export interface UserAgent {
    browser: string;
    version: string;
    engine: string;
    os: string;
    osVersion: string;
    /** Why a version can't be trusted (frozen by the browser). */
    osNote: string;
    device: 'Desktop' | 'Mobile' | 'Tablet' | 'Bot';
    brand: string;
    model: string;
    bot: string;
}

const BLINK = /Chrome|Chromium|Edge|Edg|Opera|OPR|Samsung|Brave|Vivaldi|Yandex|UC/i;

export function readUserAgent(ua: string): UserAgent {
    const info: UserAgentInfo = parseUserAgent(ua);
    const ios = /iPhone|iPad|iPod/.test(ua);
    // On iOS every browser is WebKit underneath; elsewhere Chromium-based ones are Blink
    const engine = ios
        ? 'WebKit'
        : /Firefox|FxiOS/.test(ua)
          ? 'Gecko'
          : BLINK.test(info.browser.name) || /Chrome\//.test(ua)
            ? 'Blink'
            : info.browser.engine;
    let osVersion = info.os.version;
    let osNote = '';
    if (/Mac OS X 10[._]15[._]7/.test(ua)) {
        osVersion = '10.15.7 or later';
        osNote =
            'Browsers freeze macOS at 10.15.7 in the user agent; the real version needs client hints.';
    } else if (/Windows NT 10\.0/.test(ua)) {
        osVersion = '10 or 11';
        osNote = 'Windows 11 also reports “Windows NT 10.0”; client hints tell them apart.';
    }
    // Internet Explorer 11 names itself only through Trident and rv:
    const ie = /Trident\/.*rv:(\d+[.\d]*)/.exec(ua);
    const unknown = !info.browser.name || /unknown/i.test(info.browser.name);
    return {
        browser: info.isBot
            ? info.botName || 'Bot'
            : ie && unknown
              ? 'Internet Explorer'
              : info.browser.name,
        version: ie && unknown ? ie[1] : info.browser.version,
        engine,
        os: info.os.name,
        osVersion,
        osNote,
        device: info.isBot
            ? 'Bot'
            : info.isTablet
              ? 'Tablet'
              : info.isMobile
                ? 'Mobile'
                : 'Desktop',
        brand: info.device.brand,
        model: info.device.model,
        bot: info.isBot ? info.botName : '',
    };
}

export { COMMON_USER_AGENTS } from '@legacy/user-agent/utils/user-agent-parser';

export type TokenKind =
    | 'legacy'
    | 'platform'
    | 'engine'
    | 'browser'
    | 'compat'
    | 'device'
    | 'bot'
    | 'other';
export interface UaToken {
    text: string;
    kind: TokenKind;
    note: string;
}

const BROWSER_TOKEN =
    /^(Chrome|Firefox|Edg|EdgA|EdgiOS|Edge|OPR|Opera|Version|CriOS|FxiOS|SamsungBrowser|Brave|Vivaldi|YaBrowser|UCBrowser|DuckDuckGo|Chromium)\//;
const ENGINE_TOKEN = /^(AppleWebKit|Gecko|Trident|Presto|Goanna|EdgeHTML)\//;
const BOT_TOKEN =
    /bot|crawl|spider|slurp|facebookexternalhit|curl|wget|python-requests|httpclient/i;

/** The string split into its parts, each said in words: what a reader of the header sees. */
export function uaTokens(ua: string): UaToken[] {
    const parts = ua.match(/\([^)]*\)|[^\s()]+/g) ?? [];
    const browser = readUserAgent(ua).browser.toLowerCase();
    let comments = 0;
    // The token that names the real browser: the last browser-like one (Edg comes after Chrome)
    const real =
        [...parts].reverse().find((p) => BROWSER_TOKEN.test(p) && !/^Version\//.test(p)) ?? '';
    return parts.map((text): UaToken => {
        if (text.startsWith('(')) {
            comments++;
            if (BOT_TOKEN.test(text))
                return {
                    text,
                    kind: 'bot',
                    note: 'Names a bot or crawler, and where to read about it',
                };
            return comments === 1
                ? { text, kind: 'platform', note: 'Platform: system, CPU and device' }
                : /KHTML|like Gecko/i.test(text)
                  ? { text, kind: 'compat', note: 'Says it renders like the old engines' }
                  : { text, kind: 'other', note: 'A comment added by the browser or an app' };
        }
        if (/^Mozilla\//.test(text))
            return {
                text,
                kind: 'legacy',
                note: 'Sent by every browser for old sites; means nothing',
            };
        if (BOT_TOKEN.test(text))
            return { text, kind: 'bot', note: 'Names a bot or a tool, not a browser' };
        if (ENGINE_TOKEN.test(text))
            return {
                text,
                kind: 'engine',
                note: /^Gecko\/\d{8}/.test(text)
                    ? 'Gecko, with a frozen build date'
                    : 'The rendering engine',
            };
        if (/^Mobile(\/|$)/.test(text))
            return { text, kind: 'device', note: 'A phone-sized browser' };
        if (/^Version\//.test(text))
            return { text, kind: 'browser', note: 'Safari’s real version number' };
        if (/^Safari\//.test(text))
            return browser === 'safari'
                ? { text, kind: 'compat', note: 'Safari’s build number' }
                : { text, kind: 'compat', note: 'Claims Safari for old sites' };
        if (BROWSER_TOKEN.test(text))
            return text === real
                ? { text, kind: 'browser', note: 'The browser and its version' }
                : { text, kind: 'compat', note: 'Claims a related browser for compatibility' };
        return { text, kind: 'other', note: 'Added by an app or extension, not the browser' };
    });
}

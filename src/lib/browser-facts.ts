import type { RefEntry } from '@/tools/dev-ref/reference';

type Brand = { brand: string; version: string };
type AgentData = {
    brands: Brand[];
    mobile: boolean;
    platform: string;
    getHighEntropyValues: (names: string[]) => Promise<{
        architecture?: string;
        bitness?: string;
        model?: string;
        platformVersion?: string;
        fullVersionList?: Brand[];
    }>;
};
type Connection = {
    effectiveType?: string;
    downlink?: number;
    rtt?: number;
    saveData?: boolean;
};
type ExtraNavigator = Navigator & {
    userAgentData?: AgentData;
    connection?: Connection;
    deviceMemory?: number;
    globalPrivacyControl?: boolean;
    gpu?: unknown;
};

const NOT_SHARED = 'Not shared by this browser';
const yesNo = (value: boolean) => (value ? 'Yes' : 'No');
const media = (query: string) => window.matchMedia(query).matches;

const BROWSERS: [name: string, pattern: RegExp, engine: string][] = [
    ['Edge', /Edg(?:A|iOS)?\/([\d.]+)/, 'Blink'],
    ['Opera', /OPR\/([\d.]+)/, 'Blink'],
    ['Samsung Internet', /SamsungBrowser\/([\d.]+)/, 'Blink'],
    ['Firefox', /(?:Firefox|FxiOS)\/([\d.]+)/, 'Gecko'],
    ['Chrome', /(?:Chrome|CriOS)\/([\d.]+)/, 'Blink'],
    ['Safari', /Version\/([\d.]+).*Safari/, 'WebKit'],
];
const SYSTEMS: [name: string, pattern: RegExp][] = [
    ['iPadOS', /iPad.*OS ([\d_]+)/],
    ['iOS', /iPhone OS ([\d_]+)/],
    ['Android', /Android ([\d.]+)/],
    ['ChromeOS', /CrOS/],
    ['Windows', /Windows NT/],
    ['macOS', /Mac OS X/],
    ['Linux', /Linux/],
];

export function readAgent(agent: string) {
    const browser = BROWSERS.find(([, pattern]) => pattern.test(agent));
    const system = SYSTEMS.find(([, pattern]) => pattern.test(agent));
    const onApple = system?.[0] === 'iOS' || system?.[0] === 'iPadOS';
    return {
        browser: browser?.[0] ?? 'Unknown browser',
        version: browser?.[1].exec(agent)?.[1] ?? '',
        engine: onApple ? 'WebKit' : (browser?.[2] ?? 'Unknown'),
        system: system?.[0] ?? 'Unknown system',
        systemVersion: system?.[1].exec(agent)?.[1]?.replaceAll('_', '.') ?? '',
    };
}

const isRealBrand = ({ brand }: Brand) => !/not.*brand|^chromium$/i.test(brand);

async function readBrowser(nav: ExtraNavigator) {
    const read = readAgent(nav.userAgent);
    const data = nav.userAgentData;
    const more = await data
        ?.getHighEntropyValues([
            'architecture',
            'bitness',
            'model',
            'platformVersion',
            'fullVersionList',
        ])
        .catch(() => undefined);
    const brand = (more?.fullVersionList ?? data?.brands)?.find(isRealBrand);
    const release = Number(more?.platformVersion?.split('.')[0]);
    const system = data?.platform || read.system;
    return {
        ...read,
        browser: brand?.brand ?? read.browser,
        version: brand?.version ?? read.version,
        system,
        systemVersion:
            system === 'Windows' && more?.platformVersion
                ? release >= 13
                    ? '11'
                    : release > 0
                      ? '10'
                      : '8.1 or older'
                : (more?.platformVersion ?? read.systemVersion),
        architecture: [more?.architecture, more?.bitness && `${more.bitness}-bit`]
            .filter(Boolean)
            .join(' '),
        model: more?.model ?? '',
        mobile: data?.mobile ?? /Mobi/.test(nav.userAgent),
    };
}

function readGraphics() {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl');
    if (!gl) return { version: 'No', renderer: NOT_SHARED, maker: NOT_SHARED };
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const text = (name: number) => String(gl.getParameter(name) ?? '');
    const facts = {
        version: gl instanceof WebGLRenderingContext ? 'WebGL 1' : 'WebGL 2',
        renderer: text(info?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER) || NOT_SHARED,
        maker: text(info?.UNMASKED_VENDOR_WEBGL ?? gl.VENDOR) || NOT_SHARED,
    };
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return facts;
}

function offsetText() {
    const minutes = -new Date().getTimezoneOffset();
    const at = Math.abs(minutes);
    return `UTC${minutes < 0 ? '−' : '+'}${Math.floor(at / 60)}${at % 60 ? `:${String(at % 60).padStart(2, '0')}` : ''}`;
}

const gigabytes = (bytes?: number) =>
    bytes === undefined ? NOT_SHARED : `${(bytes / 1e9).toFixed(1)} GB`;

type Fact = [
    value: string,
    name: string,
    detail: string,
    code: string,
    facts?: Record<string, string>,
    about?: string,
];

async function readFacts(): Promise<Record<string, Fact[]>> {
    const nav = navigator as ExtraNavigator;
    const browser = await readBrowser(nav);
    const storage = await nav.storage?.estimate?.().catch(() => undefined);
    const graphics = readGraphics();
    const locale = Intl.DateTimeFormat().resolvedOptions();
    const link = nav.connection;
    const now = new Date();
    const scheme = media('(prefers-color-scheme: dark)') ? 'Dark' : 'Light';
    const gamut = media('(color-gamut: rec2020)')
        ? 'Rec. 2020'
        : media('(color-gamut: p3)')
          ? 'Display P3'
          : 'sRGB';
    const pointer = media('(pointer: coarse)')
        ? 'Finger (coarse)'
        : media('(pointer: fine)')
          ? 'Mouse or pen (fine)'
          : 'None';
    const contrast = media('(prefers-contrast: more)')
        ? 'More'
        : media('(prefers-contrast: less)')
          ? 'Less'
          : 'No preference';
    const has: [name: string, yes: boolean, code: string][] = [
        ['WebAssembly', 'WebAssembly' in window, "'WebAssembly' in window"],
        ['WebGPU', Boolean(nav.gpu), "'gpu' in navigator"],
        ['Service workers', 'serviceWorker' in nav, "'serviceWorker' in navigator"],
        ['Passkeys (WebAuthn)', 'PublicKeyCredential' in window, "'PublicKeyCredential' in window"],
        ['Share menu', 'share' in nav, "'share' in navigator"],
        ['Clipboard', Boolean(nav.clipboard), 'Boolean(navigator.clipboard)'],
        ['File system access', 'showOpenFilePicker' in window, "'showOpenFilePicker' in window"],
        ['Bluetooth', 'bluetooth' in nav, "'bluetooth' in navigator"],
        ['USB', 'usb' in nav, "'usb' in navigator"],
        ['Notifications', 'Notification' in window, "'Notification' in window"],
        [
            'Page transitions',
            'startViewTransition' in document,
            "'startViewTransition' in document",
        ],
        ['Shared memory', window.crossOriginIsolated, 'window.crossOriginIsolated'],
    ];
    return {
        Browser: [
            [
                'UA',
                'Browser',
                `${browser.browser} ${browser.version}`.trim(),
                'navigator.userAgentData?.brands ?? navigator.userAgent',
                { Browser: browser.browser, Version: browser.version || NOT_SHARED },
            ],
            ['eng', 'Engine', browser.engine, 'navigator.userAgent'],
            [
                'OS',
                'Operating system',
                `${browser.system} ${browser.systemVersion}`.trim(),
                "await navigator.userAgentData?.getHighEntropyValues(['platformVersion'])",
                {
                    System: browser.system,
                    Version: browser.systemVersion || NOT_SHARED,
                    Processor: browser.architecture || NOT_SHARED,
                    ...(browser.model ? { Model: browser.model } : {}),
                },
            ],
            ['str', 'User agent', nav.userAgent, 'navigator.userAgent', {}, nav.userAgent],
            ['mob', 'Mobile browser', yesNo(browser.mobile), 'navigator.userAgentData?.mobile'],
            ['ck', 'Cookies', nav.cookieEnabled ? 'Allowed' : 'Blocked', 'navigator.cookieEnabled'],
            [
                'DNT',
                'Do not track',
                nav.doNotTrack === '1' ? 'On' : nav.doNotTrack === '0' ? 'Off' : 'Not set',
                'navigator.doNotTrack',
            ],
            [
                'GPC',
                'Global Privacy Control',
                nav.globalPrivacyControl === undefined
                    ? NOT_SHARED
                    : nav.globalPrivacyControl
                      ? 'On'
                      : 'Off',
                'navigator.globalPrivacyControl',
            ],
            [
                'PDF',
                'Built-in PDF viewer',
                yesNo(nav.pdfViewerEnabled ?? false),
                'navigator.pdfViewerEnabled',
            ],
        ],
        Screen: [
            [
                'px',
                'Screen',
                `${screen.width} × ${screen.height}`,
                '[screen.width, screen.height]',
                {
                    'In CSS pixels': `${screen.width} × ${screen.height}`,
                    'In real pixels': `${Math.round(screen.width * devicePixelRatio)} × ${Math.round(screen.height * devicePixelRatio)}`,
                    'Without system bars': `${screen.availWidth} × ${screen.availHeight}`,
                },
            ],
            [
                'vw',
                'Window',
                `${innerWidth} × ${innerHeight}`,
                '[innerWidth, innerHeight]',
                {
                    'Page area': `${innerWidth} × ${innerHeight}`,
                    'Whole window': `${outerWidth} × ${outerHeight}`,
                },
                'Changes as you resize the window.',
            ],
            [
                'dpr',
                'Pixel ratio',
                String(Math.round(devicePixelRatio * 1000) / 1000),
                'devicePixelRatio',
                {},
                'Real pixels for each CSS pixel. Browser zoom changes it too.',
            ],
            [
                'rot',
                'Orientation',
                screen.orientation?.type.startsWith('portrait') ? 'Portrait' : 'Landscape',
                'screen.orientation.type',
                screen.orientation ? { Angle: `${screen.orientation.angle}°` } : {},
            ],
            ['bit', 'Colour depth', `${screen.colorDepth}-bit`, 'screen.colorDepth'],
            ['gam', 'Colour range', gamut, "matchMedia('(color-gamut: p3)').matches"],
            [
                'HDR',
                'High dynamic range',
                yesNo(media('(dynamic-range: high)')),
                "matchMedia('(dynamic-range: high)').matches",
            ],
        ],
        Preferences: [
            ['sch', 'Colour scheme', scheme, "matchMedia('(prefers-color-scheme: dark)').matches"],
            [
                'mot',
                'Reduced motion',
                media('(prefers-reduced-motion: reduce)') ? 'On' : 'Off',
                "matchMedia('(prefers-reduced-motion: reduce)').matches",
            ],
            ['con', 'Contrast', contrast, "matchMedia('(prefers-contrast: more)').matches"],
            [
                'fc',
                'Forced colours',
                media('(forced-colors: active)') ? 'On' : 'Off',
                "matchMedia('(forced-colors: active)').matches",
            ],
        ],
        Language: [
            [
                'lang',
                'Languages',
                nav.languages.join(', '),
                'navigator.languages',
                { First: nav.language },
            ],
            [
                'TZ',
                'Time zone',
                `${locale.timeZone} · ${offsetText()}`,
                'Intl.DateTimeFormat().resolvedOptions().timeZone',
                { Zone: locale.timeZone, 'Offset now': offsetText() },
            ],
            ['fmt', 'Date format', now.toLocaleString(), 'new Date().toLocaleString()'],
            [
                '1,2',
                'Number format',
                (1234567.89).toLocaleString(),
                '(1234567.89).toLocaleString()',
            ],
            [
                'cal',
                'Calendar and digits',
                `${locale.calendar} · ${locale.numberingSystem}`,
                'Intl.DateTimeFormat().resolvedOptions()',
            ],
        ],
        Device: [
            [
                'CPU',
                'Processor threads',
                nav.hardwareConcurrency ? String(nav.hardwareConcurrency) : NOT_SHARED,
                'navigator.hardwareConcurrency',
                {},
                'Some browsers report fewer than there are, for privacy.',
            ],
            [
                'RAM',
                'Memory',
                nav.deviceMemory ? `${nav.deviceMemory} GB or more` : NOT_SHARED,
                'navigator.deviceMemory',
                {},
                'Rounded and capped by the browser, for privacy.',
            ],
            [
                'GPU',
                'Graphics',
                graphics.renderer,
                "canvas.getContext('webgl2')",
                { Renderer: graphics.renderer, Maker: graphics.maker, Version: graphics.version },
            ],
            ['tap', 'Touch points', String(nav.maxTouchPoints), 'navigator.maxTouchPoints'],
            ['ptr', 'Main pointer', pointer, "matchMedia('(pointer: fine)').matches"],
            [
                'hov',
                'Can hover',
                yesNo(media('(hover: hover)')),
                "matchMedia('(hover: hover)').matches",
            ],
            [
                'disk',
                'Storage for this site',
                gigabytes(storage?.quota),
                'await navigator.storage.estimate()',
                {
                    'Can use': gigabytes(storage?.quota),
                    'Uses now':
                        storage?.usage === undefined
                            ? NOT_SHARED
                            : `${(storage.usage / 1e6).toFixed(1)} MB`,
                },
            ],
        ],
        Network: [
            ['net', 'Online', yesNo(nav.onLine), 'navigator.onLine'],
            [
                'Mb/s',
                'Connection',
                link?.effectiveType
                    ? `Like ${link.effectiveType}${link.downlink ? ` · about ${link.downlink} Mb/s` : ''}`
                    : NOT_SHARED,
                'navigator.connection',
                link
                    ? {
                          Speed: link.downlink ? `About ${link.downlink} Mb/s` : NOT_SHARED,
                          Delay: link.rtt === undefined ? NOT_SHARED : `About ${link.rtt} ms`,
                          'Data saver': link.saveData ? 'On' : 'Off',
                      }
                    : {},
                'The browser’s own rounded guess, not a speed test.',
            ],
            ['TLS', 'Secure page', yesNo(window.isSecureContext), 'window.isSecureContext'],
        ],
        Features: has.map(([name, yes, code]): Fact => ['js', name, yesNo(yes), code]),
    };
}

export const browserEntries = async (): Promise<RefEntry[]> =>
    Object.entries(await readFacts()).flatMap(([group, facts]) =>
        facts.map(([value, name, detail, code, more = {}, about]) => ({
            value,
            name,
            detail,
            category: group.toLowerCase(),
            ...(about ? { about } : {}),
            facts: { ...(Object.keys(more).length ? more : { [name]: detail }), Group: group },
            example: [code],
        })),
    );

console.assert(
    readAgent(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0',
    ).browser === 'Edge' &&
        readAgent(
            'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0 Mobile/15E148 Safari/604.1',
        ).engine === 'WebKit',
    'browsers are told apart by their own token, and iOS always runs WebKit',
);

import { readUserAgent } from '@/features/network/ua';
import type { ValueRow } from '@/features/utilities/components/kit';

/** What this browser and device report about themselves (Browser Info, and the AI Workspace). */
export function deviceInfo(): ValueRow[] {
    const agent = readUserAgent(navigator.userAgent);
    const rows: Record<string, string | number> = {
        Browser: [agent.browser, agent.version].filter(Boolean).join(' '),
        Engine: agent.engine,
        'Operating system': [agent.os, agent.osVersion].filter(Boolean).join(' '),
        Device: agent.device,
        'User agent': navigator.userAgent,
        Language: navigator.language,
        Platform: navigator.platform,
        'Logical processors': navigator.hardwareConcurrency,
        Display: screen.width + ' × ' + screen.height,
        'Available display': screen.availWidth + ' × ' + screen.availHeight,
        Viewport: innerWidth + ' × ' + innerHeight,
        'Pixel ratio': devicePixelRatio,
        'Color depth': screen.colorDepth + ' bits',
        'Time zone': Intl.DateTimeFormat().resolvedOptions().timeZone,
        Connection: navigator.onLine ? 'Online' : 'Offline',
        'Secure context': isSecureContext ? 'Yes' : 'No',
        'Cookies enabled': navigator.cookieEnabled ? 'Yes' : 'No',
        'Touch points': navigator.maxTouchPoints,
        'Web Workers': typeof Worker === 'function' ? 'Available' : 'Unavailable',
        WebAssembly: typeof WebAssembly === 'object' ? 'Available' : 'Unavailable',
        'Web Crypto': crypto.subtle ? 'Available' : 'Unavailable',
        'Clipboard API': navigator.clipboard ? 'Available' : 'Unavailable',
        'Camera / microphone API':
            typeof navigator.mediaDevices?.getUserMedia === 'function'
                ? 'Available'
                : 'Unavailable',
        'Preferred theme': matchMedia('(prefers-color-scheme: dark)').matches ? 'Dark' : 'Light',
        'Reduced motion': matchMedia('(prefers-reduced-motion: reduce)').matches ? 'Yes' : 'No',
    };
    return Object.entries(rows).map(([label, value]) => ({
        label,
        value: String(value),
        plain: true,
    }));
}

/** The rows as Label: value lines, as Copy gives them. */
export const deviceText = (rows: ValueRow[]) =>
    rows.map(({ label, value }) => label + ': ' + value).join('\n');

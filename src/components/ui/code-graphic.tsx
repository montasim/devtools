import { useToolValues } from '@/hooks/use-tool-values';
import {
    ean13,
    ean8,
    highlightCode,
    LANGUAGE_NAMES,
    pseudoBars,
    qrMatrix,
    upcA,
} from '@/lib/code-graphic';
import { cn } from '@/lib/utils';

type Kind = 'qr' | 'barcode' | 'ean' | 'upc' | 'shot';

function text(value: unknown, fallback: string) {
    return value === undefined || value === '' ? fallback : String(value);
}

function qrPayload(values: Record<string, unknown>) {
    const type = text(values['content-type'], 'URL');
    if (type === 'Wi-Fi') {
        const escape = (value: string) =>
            value
                .replaceAll('\\', '\\\\')
                .replaceAll(';', '\\;')
                .replaceAll(',', '\\,')
                .replaceAll(':', '\\:')
                .replaceAll('"', '\\"');
        const security = text(values['wifi-security'], 'WPA');
        const hidden = values['wifi-hidden'] === true || values['wifi-hidden'] === 'true';
        return `WIFI:T:${security};S:${escape(text(values['wifi-ssid'], 'Guest Wi-Fi'))};P:${escape(text(values['wifi-password'], ''))};H:${hidden ? 'true' : 'false'};;`;
    }
    if (type === 'Contact') {
        const line = (key: string, label: string) => {
            const value = text(values[key], '');
            return value ? `${label}:${value}` : '';
        };
        return [
            'BEGIN:VCARD',
            'VERSION:3.0',
            line('contact-name', 'FN'),
            line('contact-organization', 'ORG'),
            line('contact-phone', 'TEL'),
            line('contact-email', 'EMAIL'),
            line('contact-website', 'URL'),
            'END:VCARD',
        ]
            .filter(Boolean)
            .join('\n');
    }
    if (type === 'Email') {
        const address = encodeURIComponent(text(values['email-address'], 'alex@example.com'));
        const subject = encodeURIComponent(text(values['email-subject'], ''));
        const body = encodeURIComponent(text(values['email-body'], ''));
        const query = [subject ? `subject=${subject}` : '', body ? `body=${body}` : '']
            .filter(Boolean)
            .join('&');
        return `mailto:${address}${query ? `?${query}` : ''}`;
    }
    return text(values.content, 'https://example.com/menu');
}

function CodeGraphic({ kind, phone }: { kind: Kind; phone?: boolean }) {
    const ctx = useToolValues();
    const values = Object.fromEntries(
        (ctx?.fields ?? []).map((f) => [f.key, ctx?.values[f.key] ?? f.i]),
    );
    const dark = text(values.dark, '#000000');
    const light = text(values.light, '#ffffff');
    if (kind === 'shot') {
        const dark = values.theme === 'dark';
        return (
            <figure
                aria-label="Code image preview"
                className={cn(
                    'overflow-hidden rounded-xl shadow-lg transition-colors duration-200',
                    phone ? 'w-[300px]' : 'w-[520px]',
                    dark
                        ? 'bg-[#1e1e2e] text-[#cdd6f4]'
                        : 'bg-white text-[#1f2328] ring-1 ring-black/10',
                )}
            >
                <figcaption className="flex items-center gap-1.5 px-4 py-3 text-xs opacity-70">
                    <span className="size-2.5 rounded-full bg-[#ff5f57]" />
                    <span className="size-2.5 rounded-full bg-[#febc2e]" />
                    <span className="size-2.5 rounded-full bg-[#28c840]" />
                    <span className="ml-2">{text(values.filename, 'example.js')}</span>
                    <span className="ml-auto">
                        {LANGUAGE_NAMES[text(values.language, 'javascript')] ?? ''}
                    </span>
                </figcaption>
                <pre className="overflow-hidden px-5 pb-5 font-mono text-sm leading-6 whitespace-pre-wrap">
                    {highlightCode(
                        text(values.source, 'const message = "Hello, world!";'),
                        text(values.language, 'javascript'),
                    ).map((token, i) => (
                        <span
                            key={i}
                            className={cn(
                                token.kind === 'keyword' &&
                                    (dark ? 'text-[#cba6f7]' : 'text-[#8250df]'),
                                token.kind === 'string' &&
                                    (dark ? 'text-[#a6e3a1]' : 'text-[#0a3069]'),
                                token.kind === 'number' &&
                                    (dark ? 'text-[#fab387]' : 'text-[#0550ae]'),
                                token.kind === 'comment' && 'italic opacity-60',
                                token.kind === 'tag' &&
                                    (dark ? 'text-[#89b4fa]' : 'text-[#116329]'),
                            )}
                        >
                            {token.text}
                        </span>
                    ))}
                </pre>
            </figure>
        );
    }
    if (kind === 'qr') {
        const margin = Number(values.margin ?? 2);
        const modules = { L: 21, M: 25, Q: 29, H: 33 }[text(values.level, 'M')] ?? 25;
        const matrix = qrMatrix(qrPayload(values), modules);
        const span = matrix.length + margin * 2;
        return (
            <svg
                role="img"
                aria-label="QR code preview"
                viewBox={`0 0 ${span} ${span}`}
                className={phone ? 'size-[220px] shadow-sm' : 'size-[300px] shadow-sm'}
                shapeRendering="crispEdges"
            >
                <rect width={span} height={span} fill={light} />
                {matrix.flatMap((row, r) =>
                    row.map((on, c) =>
                        on ? (
                            <rect
                                key={`${r}-${c}`}
                                x={c + margin}
                                y={r + margin}
                                width={1}
                                height={1}
                                fill={dark}
                            />
                        ) : null,
                    ),
                )}
            </svg>
        );
    }
    const raw = text(values.value, kind === 'upc' ? '03600029145' : '400638133393');
    const format = text(values.format, kind === 'upc' ? 'UPC-A' : 'EAN-13');
    const code =
        format === 'UPC-A' || kind === 'upc'
            ? upcA(raw)
            : format === 'EAN-13'
              ? ean13(raw)
              : format === 'EAN-8'
                ? ean8(raw)
                : { digits: raw, bits: pseudoBars(raw) };
    const showText = values.labels !== 'Hide';
    const width = code.bits.length + 20;
    return (
        <svg
            role="img"
            aria-label="Barcode preview"
            viewBox={`0 0 ${width} ${showText ? 70 : 60}`}
            className={phone ? 'w-[260px] bg-white shadow-sm' : 'w-[380px] bg-white shadow-sm'}
            shapeRendering="crispEdges"
        >
            <rect width={width} height={showText ? 70 : 60} fill="#ffffff" />
            {[...code.bits].map((bit, i) =>
                bit === '1' ? (
                    <rect key={i} x={10 + i} y={5} width={1} height={50} fill="#000000" />
                ) : null,
            )}
            {showText ? (
                <text
                    x={width / 2}
                    y={66}
                    textAnchor="middle"
                    fontSize={9}
                    fontFamily="monospace"
                    fill="#000000"
                >
                    {code.digits}
                </text>
            ) : null}
        </svg>
    );
}

export { CodeGraphic, type Kind as CodeGraphicKind };

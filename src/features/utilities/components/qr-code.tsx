import QRCode from 'qrcode';
import { useEffect, useState } from 'react';

import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { CopyChip } from '@/features/json/components/result/cards-view';
import { ToolError } from '@/features/security/components/security-results';
import {
    Bar,
    BarSelect,
    Empty,
    Motion,
    Panel,
    SecretBox,
    SPLIT,
    SplitDownload,
    TextPane,
} from '@/features/security/components/security-ui';
import type { Operation } from '@/features/security/components/security-workspace';
import { WorkSkeleton } from '@/features/security/components/skeletons';
import { imageFormats } from '@/features/security/components/text-formats';

import { usePreference } from '../preferences';
import {
    LEVELS,
    QR_CONTENT_TYPES,
    QR_WIFI_SECURITY,
    qrContent,
    qrErrorMessage,
    type Level,
    type QrContentType,
} from '../qr';
import { NumberField } from './kit';

/** A color swatch that opens the color picker. */
function ColorSwatch({
    label,
    value,
    onChange,
}: {
    label: string;
    value: string;
    onChange: (v: string) => void;
}) {
    return (
        <label className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            {label}
            <span
                className="relative size-8 cursor-pointer overflow-hidden rounded-lg border border-slate-200 dark:border-white/10"
                style={{ background: value }}
            >
                <input
                    type="color"
                    aria-label={label}
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    className="absolute inset-0 size-full cursor-pointer opacity-0"
                />
            </span>
        </label>
    );
}

/** QR code: content on the left, with settings and downloads above the preview. */
export default function QrCodePage({ operation }: { operation: Operation }) {
    const [text, setText] = usePreference('qr.text', '');
    const [type, setType] = useState<QrContentType>('text');
    const [address, setAddress] = useState('');
    const [detail, setDetail] = useState('');
    const [message, setMessage] = useState('');
    const [security, setSecurity] = useState<(typeof QR_WIFI_SECURITY)[number]['value']>('WPA');
    const [hidden, setHidden] = useState(false);
    const [size, setSize] = usePreference('qr.size', 320);
    const [level, setLevel] = usePreference<Level>('qr.level', 'M');
    const [margin, setMargin] = usePreference('qr.margin', 2);
    const [dark, setDark] = usePreference('qr.dark', '#000000');
    const [light, setLight] = usePreference('qr.light', '#ffffff');
    const [result, setResult] = useState<{ key: string; svg?: string; error?: string }>();
    const payload =
        type === 'text' ? text : qrContent(type, { address, detail, message, security, hidden });
    const px = Number.isFinite(size) ? Math.min(2048, Math.max(64, size)) : 320;
    const marginN = Number.isFinite(margin) ? Math.min(10, Math.max(0, margin)) : 2;
    const options = { errorCorrectionLevel: level, margin: marginN, color: { dark, light } };
    const key = JSON.stringify([payload, level, marginN, dark, light]);
    const svg = result?.key === key ? (result.svg ?? '') : '';
    const error = result?.key === key ? result.error : undefined;

    // The code follows the content and settings (drawn as SVG; PNG is made on download)
    useEffect(() => {
        let alive = true;
        if (!payload.trim()) return;
        QRCode.toString(payload, {
            errorCorrectionLevel: level,
            margin: marginN,
            color: { dark, light },
            type: 'svg',
        }).then(
            (out) => {
                if (!alive) return;
                setResult({ key, svg: out });
            },
            (e: Error) => alive && setResult({ key, error: qrErrorMessage(e) }),
        );
        return () => {
            alive = false;
        };
    }, [payload, key, level, marginN, dark, light]);

    const { publish } = operation;
    useEffect(() => {
        publish(
            type !== 'wifi' && svg
                ? { cards: [{ label: 'QR code content', text: payload }], text: payload }
                : undefined,
        );
    }, [publish, payload, svg, type]);

    // PNG at the chosen size (the SVG has none)
    const png = async () =>
        (await fetch(await QRCode.toDataURL(payload, { ...options, width: px }))).blob();
    const ready = !!payload.trim() && !error && !!svg;
    const typePicker = (
        <BarSelect
            label="Content type"
            value={type}
            options={QR_CONTENT_TYPES}
            onChange={(next) => {
                setType(next);
                setAddress('');
                setDetail('');
                setMessage('');
                setHidden(false);
            }}
        />
    );
    const field = (label: string, value: string, update: (value: string) => void) => (
        <label className="grid gap-1.5 text-sm">
            {label}
            <Input value={value} onChange={(event) => update(event.target.value)} />
        </label>
    );
    return (
        <div data-enter-group className={SPLIT}>
            {type === 'text' ? (
                <TextPane
                    title="Content"
                    text={text}
                    setText={setText}
                    settings={typePicker}
                    placeholder="A link, some text, a phone number (tel:+44…), an email (mailto:…)"
                />
            ) : (
                <Panel fill title="Content" settings={typePicker}>
                    <div className="grid gap-3 p-4">
                        {type === 'wifi' && (
                            <>
                                {field('Network name (SSID)', address, setAddress)}
                                <BarSelect
                                    label="Security"
                                    value={security}
                                    options={QR_WIFI_SECURITY}
                                    onChange={setSecurity}
                                />
                                {security !== 'nopass' && (
                                    <SecretBox
                                        label="Network password"
                                        placeholder="Enter the password"
                                        value={detail}
                                        onChange={setDetail}
                                    />
                                )}
                                <label className="flex items-center gap-2 text-sm">
                                    <Checkbox
                                        checked={hidden}
                                        onCheckedChange={(next) => setHidden(next === true)}
                                    />{' '}
                                    Hidden network
                                </label>
                            </>
                        )}
                        {type === 'contact' && (
                            <>
                                {field('Name', address, setAddress)}
                                {field('Phone', detail, setDetail)}
                                {field('Email', message, setMessage)}
                            </>
                        )}
                        {type === 'email' && (
                            <>
                                {field('Recipient', address, setAddress)}
                                {field('Subject', detail, setDetail)}
                                {field('Message', message, setMessage)}
                            </>
                        )}
                        {type === 'sms' && (
                            <>
                                {field('Phone', address, setAddress)}
                                {field('Message', message, setMessage)}
                            </>
                        )}
                    </div>
                </Panel>
            )}
            <Panel
                fill
                title="QR code"
                footer={
                    ready ? (
                        <>
                            <span>
                                {payload.length.toLocaleString()}{' '}
                                {payload.length === 1 ? 'character' : 'characters'}
                            </span>
                            <span>Error correction {level}</span>
                            <span>
                                PNG {px.toLocaleString()} × {px.toLocaleString()} px
                            </span>
                        </>
                    ) : error ? (
                        'QR code unavailable'
                    ) : (
                        'Waiting for content'
                    )
                }
                actions={
                    <>
                        {ready && <CopyChip text={payload} what="QR code content" />}
                        <SplitDownload
                            disabled={!ready}
                            formats={
                                ready
                                    ? imageFormats({ svg, png, base: 'qr-code', title: 'QR code' })
                                    : []
                            }
                        />
                    </>
                }
            >
                <details className="shrink-0 border-b border-slate-200 dark:border-white/10">
                    <summary className="cursor-pointer px-4 py-3 text-sm font-medium">
                        Appearance and export size
                    </summary>
                    <Bar className="px-4">
                        <BarSelect
                            label="Error correction"
                            value={level}
                            onChange={setLevel}
                            options={LEVELS}
                        />
                        <NumberField
                            label="PNG size"
                            value={size}
                            onChange={setSize}
                            min={64}
                            max={2048}
                            step={32}
                            suffix="px"
                            width="w-24"
                        />
                        <NumberField
                            label="Margin"
                            value={margin}
                            onChange={setMargin}
                            min={0}
                            max={10}
                            width="w-16"
                        />
                        <ColorSwatch label="Code" value={dark} onChange={setDark} />
                        <ColorSwatch label="Background" value={light} onChange={setLight} />
                    </Bar>
                </details>
                <Motion
                    motionKey={!payload.trim() ? 'empty' : error ? 'error' : 'code'}
                    className="flex min-h-0 flex-1 flex-col"
                >
                    {!payload.trim() ? (
                        <Empty task="qr-create" title="Your QR code will appear here">
                            Fill in the content to generate a code you can download as PNG or SVG.
                        </Empty>
                    ) : error ? (
                        <div className="p-4">
                            <ToolError message={error} />
                        </div>
                    ) : !svg ? (
                        <WorkSkeleton kind="image" label="Generating QR code" />
                    ) : (
                        <div className="grid flex-1 place-items-center p-6">
                            <div
                                key={svg}
                                role="img"
                                aria-label="Generated QR code"
                                className="sec-swap w-full max-w-[22rem] rounded-xl border border-slate-200 p-2 dark:border-white/10 [&>svg]:block [&>svg]:size-full"
                                style={{ background: light }}
                                dangerouslySetInnerHTML={{ __html: svg }}
                            />
                        </div>
                    )}
                </Motion>
            </Panel>
        </div>
    );
}

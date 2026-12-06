import QRCode from 'qrcode';
import { useEffect, useState } from 'react';

import { ToolError } from '@/features/security/components/security-results';
import {
    Bar,
    BarSelect,
    Empty,
    Motion,
    Panel,
    SPLIT,
    SplitDownload,
    TextPane,
} from '@/features/security/components/security-ui';
import type { Operation } from '@/features/security/components/security-workspace';
import { imageFormats } from '@/features/security/components/text-formats';

import { usePreference } from '../preferences';
import { LEVELS, qrErrorMessage, type Level } from '../qr';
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
    const [size, setSize] = usePreference('qr.size', 320);
    const [level, setLevel] = usePreference<Level>('qr.level', 'M');
    const [margin, setMargin] = usePreference('qr.margin', 2);
    const [dark, setDark] = usePreference('qr.dark', '#000000');
    const [light, setLight] = usePreference('qr.light', '#ffffff');
    const [svg, setSvg] = useState('');
    const [error, setError] = useState('');
    const px = Number.isFinite(size) ? Math.min(2048, Math.max(64, size)) : 320;
    const marginN = Number.isFinite(margin) ? Math.min(10, Math.max(0, margin)) : 2;
    const options = { errorCorrectionLevel: level, margin: marginN, color: { dark, light } };

    // The code follows the content and settings (drawn as SVG; PNG is made on download)
    useEffect(() => {
        let alive = true;
        if (!text.trim()) return;
        QRCode.toString(text, {
            errorCorrectionLevel: level,
            margin: marginN,
            color: { dark, light },
            type: 'svg',
        }).then(
            (out) => {
                if (!alive) return;
                setSvg(out);
                setError('');
            },
            (e: Error) => alive && setError(qrErrorMessage(e)),
        );
        return () => {
            alive = false;
        };
    }, [text, level, marginN, dark, light]);

    const { publish } = operation;
    useEffect(() => {
        publish(text.trim() ? { cards: [{ label: 'QR code content', text }], text } : undefined);
    }, [publish, text]);

    // PNG at the chosen size (the SVG has none)
    const png = async () =>
        (await fetch(await QRCode.toDataURL(text, { ...options, width: px }))).blob();
    const ready = !!text.trim() && !error && !!svg;
    return (
        <div data-enter-group className={SPLIT}>
            <TextPane
                title="Content"
                text={text}
                setText={setText}
                placeholder="A link, some text, a phone number (tel:+44…), an email (mailto:…)"
            />
            <Panel
                fill
                title="QR code"
                footer={
                    ready ? (
                        <>
                            <span>
                                {text.length.toLocaleString()}{' '}
                                {text.length === 1 ? 'character' : 'characters'}
                            </span>
                            <span>Error correction {level}</span>
                            <span>
                                PNG {px.toLocaleString()} × {px.toLocaleString()} px
                            </span>
                        </>
                    ) : error && text.trim() ? (
                        'QR code unavailable'
                    ) : (
                        'Waiting for content'
                    )
                }
                actions={
                    <SplitDownload
                        disabled={!ready}
                        formats={
                            ready
                                ? imageFormats({ svg, png, base: 'qr-code', title: 'QR code' })
                                : []
                        }
                    />
                }
            >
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
                <Motion
                    motionKey={!text.trim() ? 'empty' : error ? 'error' : 'code'}
                    className="flex min-h-0 flex-1 flex-col"
                >
                    {!text.trim() ? (
                        <Empty task="qr-create" title="Your QR code will appear here">
                            Type or paste a link or some text on the left. The code updates as you
                            type; download it as PNG or SVG.
                        </Empty>
                    ) : error ? (
                        <div className="p-4">
                            <ToolError message={error} />
                        </div>
                    ) : (
                        <div className="grid flex-1 place-items-center p-6">
                            <div
                                key={svg}
                                role="img"
                                aria-label={`QR code for ${text.slice(0, 80)}`}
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

import {
    ColorPickerIcon,
    FileScriptIcon,
    LockPasswordIcon,
    SecurityCheckIcon,
    ViewIcon,
    ViewOffSlashIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useNavigate } from '@tanstack/react-router';
import { useEffect, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { DownloadButton } from '@/features/json/components/download-button';
import { CopyChip } from '@/features/json/components/result/cards-view';
import { CodeView } from '@/features/json/components/result/code-view';
import type { DownloadFormat } from '@/features/json/download/formats';
import { taskLink } from '@/features/json/tasks/registry';
import { ToolError } from '@/features/security/components/security-results';
import { BarSelect, Empty, Motion, Panel } from '@/features/security/components/security-ui';
import { WorkSkeleton } from '@/features/security/components/skeletons';
import { handOffSecret } from '@/features/security/handoff';
import { Chips } from '@/features/utilities/components/kit';
import { useUtilityPreferences, usePreference } from '@/features/utilities/preferences';
import { colorFromRgb, formatHsl, formatRgb } from '@legacy/color/utils/color-operations';
import { saveFile } from '@/lib/download';
import { cn } from '@/lib/utils';

import { type Picture, pixelsOf } from './image';
import { medianCut, paletteCode, type Swatch } from './palette';
import { describeQr, type QrRow } from './qr-content';
import { readQr } from './qr-read';

/** A value read from the code; a secret shows dots until the eye is pressed. */
function QrRowItem({ row }: { row: QrRow }) {
    const [visible, setVisible] = useState(false);
    return (
        <li className="sec-row flex min-w-0 items-center gap-4 px-4 py-3 hover:bg-slate-50/70 dark:hover:bg-white/[0.02]">
            <p className="w-36 shrink-0 text-sm font-medium text-slate-800 sm:w-44 dark:text-slate-100">
                {row.label}
            </p>
            <p className="flex min-w-0 flex-1 items-center gap-2 font-mono text-sm break-all text-slate-900 dark:text-white">
                {row.secret && (
                    <HugeiconsIcon
                        icon={LockPasswordIcon}
                        size={14}
                        className="shrink-0 text-slate-400"
                    />
                )}
                {visible || !row.secret ? row.value : '•'.repeat(Math.min(row.value.length, 16))}
            </p>
            {row.secret && (
                <button
                    type="button"
                    aria-label={`${visible ? 'Hide' : 'Show'} ${row.label.toLowerCase()}`}
                    title={visible ? 'Hide' : 'Show'}
                    onClick={() => setVisible(!visible)}
                    className="grid size-7 shrink-0 place-items-center rounded-md text-slate-400 hover:bg-slate-200/60 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-slate-200"
                >
                    <HugeiconsIcon icon={visible ? ViewOffSlashIcon : ViewIcon} size={16} />
                </button>
            )}
            <CopyChip text={row.value} what={row.label} iconOnly />
        </li>
    );
}

type Read = { key: string; text: string | null } | { key: string; error: string };

/** QR reader: the code's text, and what it is (link, Wi-Fi, contact, 2FA setup…). */
export function QrRead({ pic }: { pic: Picture | null }) {
    const [read, setRead] = useState<Read | null>(null);
    const setPref = useUtilityPreferences((s) => s.set);
    const navigate = useNavigate();
    const key = pic?.url ?? '';
    useEffect(() => {
        if (!pic) return;
        let gone = false;
        readQr(pic.bitmap).then(
            (text) => !gone && setRead({ key: pic.url, text }),
            (e: Error) => !gone && setRead({ key: pic.url, error: e.message }),
        );
        return () => {
            gone = true;
        };
    }, [pic]);
    const now = read?.key === key ? read : null;
    const text = now && 'text' in now ? now.text : null;
    const content = text != null ? describeQr(text) : null;
    return (
        <Panel
            fill
            flush
            title={content ? content.title : 'Decoded'}
            actions={text != null && <CopyChip text={text} what="The decoded text" />}
        >
            <Motion
                motionKey={!pic ? 'empty' : !now ? 'busy' : text != null ? key : 'none'}
                className="flex min-h-0 flex-1 flex-col overflow-auto"
            >
                {!pic ? (
                    <Empty task="qr-read" title="The QR code’s text will appear here">
                        Drop, paste or choose a picture of a QR code on the left: a screenshot or a
                        photo. It is read in your browser and never uploaded.
                    </Empty>
                ) : !now ? (
                    <WorkSkeleton kind="report" label="Looking for a QR code…" />
                ) : 'error' in now ? (
                    <div className="p-4">
                        <ToolError message={now.error} />
                    </div>
                ) : text == null || !content ? (
                    <div className="p-4">
                        <ToolError message="No QR code found in this picture. Crop closer to the code, or try a sharper, straighter photo." />
                    </div>
                ) : (
                    <div className="grid content-start">
                        {content.rows.length > 0 && (
                            <ul className="sec-cascade divide-y divide-slate-200 border-b border-slate-200 dark:divide-white/10 dark:border-white/10">
                                {content.rows.map((r) => (
                                    <QrRowItem key={r.label} row={r} />
                                ))}
                            </ul>
                        )}
                        {content.otpSecret && (
                            <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 px-4 py-3 text-sm text-slate-600 dark:border-white/10 dark:text-slate-300">
                                <Button
                                    variant="primary"
                                    size="sm"
                                    onClick={() => {
                                        handOffSecret(content.otpSecret!);
                                        // The code page's own settings, so its codes match this setup
                                        const o = content.otpOptions!;
                                        if (o.digits === '6' || o.digits === '8')
                                            setPref('totp.digits', o.digits);
                                        if (o.period === '30' || o.period === '60')
                                            setPref('totp.period', o.period);
                                        if (['SHA1', 'SHA256', 'SHA512'].includes(o.algorithm))
                                            setPref('totp.alg', o.algorithm);
                                        void navigate(taskLink('totp-code'));
                                    }}
                                >
                                    <HugeiconsIcon icon={SecurityCheckIcon} size={14} />
                                    Open in Authenticator
                                </Button>
                                The secret goes straight to the code page, and is never saved.
                            </div>
                        )}
                        {content.kind !== 'wifi' && content.kind !== 'otp' && (
                            <div className="bg-slate-50/60 dark:bg-white/[0.02]">
                                <CodeView text={text} language="text" wrap />
                            </div>
                        )}
                    </div>
                )}
            </Motion>
        </Panel>
    );
}

const AS = [
    { value: 'swatches', label: 'Swatches' },
    { value: 'css', label: 'CSS' },
    { value: 'tailwind', label: 'Tailwind' },
    { value: 'json', label: 'JSON' },
] as const;
type As = (typeof AS)[number]['value'];
const FILES: Record<Exclude<As, 'swatches'>, { file: string; mime: string; label: string }> = {
    css: { file: 'palette.css', mime: 'text/css', label: 'CSS variables' },
    tailwind: { file: 'palette.tailwind.js', mime: 'text/javascript', label: 'Tailwind colors' },
    json: { file: 'palette.json', mime: 'application/json', label: 'JSON' },
};

/** One colour: the swatch, its share of the picture, every way to write it, and Open in Color. */
function SwatchCard({ s, onOpen }: { s: Swatch; onOpen: () => void }) {
    const c = colorFromRgb({ r: s.rgb[0], g: s.rgb[1], b: s.rgb[2] });
    const values = [s.hex, formatRgb(c), formatHsl(c)];
    return (
        <li className="sec-row overflow-hidden rounded-xl border border-slate-200 dark:border-white/10">
            <button
                type="button"
                onClick={onOpen}
                title="Open in the Color tool"
                className="group relative block h-20 w-full"
                style={{ background: s.hex }}
            >
                <span className="absolute top-2 right-2 grid size-7 place-items-center rounded-md bg-white/80 text-slate-700 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 dark:bg-black/50 dark:text-slate-100">
                    <HugeiconsIcon icon={ColorPickerIcon} size={14} />
                </span>
                <span className="absolute bottom-2 left-2 rounded-md bg-white/80 px-1.5 py-0.5 text-xs font-medium text-slate-700 tabular-nums dark:bg-black/50 dark:text-slate-100">
                    {Math.max(1, Math.round(s.share * 100))}%
                </span>
            </button>
            <ul className="divide-y divide-slate-100 dark:divide-white/5">
                {values.map((v) => (
                    <li key={v} className="flex items-center justify-between gap-2 px-3 py-1.5">
                        <span className="truncate font-mono text-xs text-slate-700 dark:text-slate-200">
                            {v}
                        </span>
                        <CopyChip text={v} what={v} iconOnly />
                    </li>
                ))}
            </ul>
        </li>
    );
}

/** Palette: the picture's main colours (median cut on a scaled-down copy). */
export function PaletteResult({ pic }: { pic: Picture | null }) {
    const [count, setCount] = usePreference('image.palette.count', 6);
    const [as, setAs] = usePreference<As>('image.palette.as', 'swatches');
    const setPref = useUtilityPreferences((s) => s.set);
    const navigate = useNavigate();
    const key = pic ? `${pic.url}|${count}` : '';
    // A 160 px copy is plenty for the main colours, and quick enough to redo as the count changes
    const now = useMemo((): { swatches: Swatch[] } | { error: string } | null => {
        if (!pic) return null;
        try {
            return { swatches: medianCut(pixelsOf(pic.bitmap, 160).data, count) };
        } catch (e) {
            return { error: (e as Error).message };
        }
    }, [pic, count]);
    const swatches = now && 'swatches' in now ? now.swatches : [];
    const formats: DownloadFormat[] = swatches.length
        ? (Object.keys(FILES) as (keyof typeof FILES)[]).map((k, i) => ({
              id: k,
              group: 'Data',
              label: FILES[k].label,
              hint: FILES[k].file,
              icon: FileScriptIcon,
              file: FILES[k].file,
              isDefault: as === 'swatches' ? i === 0 : as === k,
              build: async () => ({ data: paletteCode(swatches, k), mime: FILES[k].mime }),
          }))
        : [];
    const open = (s: Swatch) => {
        setPref('color.hex', s.hex);
        void navigate(taskLink('color-picker'));
    };
    return (
        <Panel
            fill
            flush
            title="Palette"
            actions={
                <>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 sm:mr-2">
                        <BarSelect
                            label="Colours"
                            value={String(count)}
                            onChange={(v) => setCount(Number(v))}
                            options={[4, 5, 6, 8, 10].map((n) => ({
                                value: String(n),
                                label: String(n),
                            }))}
                        />
                        <Chips label="Show" value={as} onChange={setAs} items={AS} />
                    </div>
                    {as !== 'swatches' && swatches.length > 0 && (
                        <CopyChip text={paletteCode(swatches, as)} what={FILES[as].label} />
                    )}
                    <DownloadButton
                        formats={formats}
                        disabled={!swatches.length}
                        onPick={(f) =>
                            void f.build?.().then(({ data, mime }) => saveFile(data, f.file, mime))
                        }
                    />
                </>
            }
        >
            <Motion
                motionKey={!now ? 'empty' : 'error' in now ? 'error' : `${key}|${as}`}
                className="flex min-h-0 flex-1 flex-col overflow-auto"
            >
                {!now ? (
                    <Empty task="image-palette" title="The picture’s colours will appear here">
                        Drop, paste or choose an image on the left. Its main colours are found in
                        your browser: it is never uploaded.
                    </Empty>
                ) : 'error' in now ? (
                    <div className="p-4">
                        <ToolError message={now.error} />
                    </div>
                ) : !swatches.length ? (
                    <div className="p-4">
                        <ToolError message="This picture is fully transparent: there are no colours to find." />
                    </div>
                ) : as === 'swatches' ? (
                    <ul
                        className={cn(
                            'sec-cascade grid content-start gap-3 p-4',
                            'grid-cols-[repeat(auto-fill,minmax(12rem,1fr))]',
                        )}
                    >
                        {swatches.map((s) => (
                            <SwatchCard key={s.hex} s={s} onOpen={() => open(s)} />
                        ))}
                    </ul>
                ) : (
                    <CodeView
                        text={paletteCode(swatches, as)}
                        wrap={false}
                        language={as === 'json' ? 'json' : as === 'css' ? 'css' : 'javascript'}
                    />
                )}
            </Motion>
        </Panel>
    );
}

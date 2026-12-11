import { ColorPickerIcon, PaintBoardIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';

import {
    colorFromHex,
    colorFromHsl,
    colorFromRgb,
    DEFAULT_COLOR,
    type ColorState,
} from '@legacy/color/utils/color-operations';
import { Button } from '@/components/ui/button';
import { ResultActions } from '@/features/security/components/security-results';
import { Panel, SPLIT } from '@/features/security/components/security-ui';
import type { Operation } from '@/features/security/components/security-workspace';
import { useHandedInput } from '@/features/library/paste-input';

import { usePreference } from '../preferences';
import { contrast, formatHsv, formats, parseColor } from './color-model';
import { rowsReport, Section, TextBox, ValueRows, type ValueRow } from './kit';

/** One slider row: name, the track, and the number. */
function Slider({
    label,
    value,
    max,
    step = 1,
    onChange,
    track,
}: {
    label: string;
    value: number;
    max: number;
    step?: number;
    onChange: (v: number) => void;
    track?: string;
}) {
    return (
        <label className="grid grid-cols-[5.5rem_1fr_3rem] items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
            {label}
            <input
                type="range"
                min={0}
                max={max}
                step={step}
                value={value}
                onChange={(e) => onChange(e.target.valueAsNumber)}
                className="h-2 w-full cursor-pointer appearance-none rounded-full accent-brand-600"
                style={track ? { background: track } : undefined}
            />
            <span className="text-right font-mono tabular-nums text-slate-800 dark:text-slate-100">
                {step < 1 ? value.toFixed(2) : Math.round(value)}
            </span>
        </label>
    );
}

interface EyeDropperWindow {
    EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> };
}

/** Color picker: the color and its controls on the left, every format and its contrast on the right. */
export default function ColorPicker({ operation }: { operation: Operation }) {
    const [hex, setHex] = usePreference('color.hex', DEFAULT_COLOR.hex);
    const [alpha, setAlpha] = usePreference('color.alpha', 1);
    const color: ColorState = useMemo(() => ({ ...colorFromHex(hex), alpha }), [alpha, hex]);
    const f = formats(color);
    const hsv = formatHsv(color);
    const [typed, setTyped] = useState('');
    const typedColor = typed.trim() ? parseColor(typed) : null;

    const apply = (c: ColorState) => {
        setHex(c.hex);
        setAlpha(c.alpha);
    };
    // Open in tool: a color in any format; one that does not parse stays typed, with its message
    useHandedInput(operation.initialInput, typed, (value) => {
        const handed = parseColor(value);
        if (handed) apply(handed);
        else setTyped(value);
    });
    const rows = useMemo<ValueRow[]>(
        () => [
            { label: 'HEX', value: f.hex, current: true },
            { label: 'RGB', value: f.rgb },
            { label: 'HSL', value: f.hsl },
            { label: 'HSV', value: hsv },
            { label: 'OKLCH', value: f.oklch, detail: 'perceptual, CSS Color 4' },
            { label: 'CSS variable', value: `--color: ${f.hex};` },
        ],
        [f.hex, f.hsl, f.oklch, f.rgb, hsv],
    );
    const contrastRows = useMemo<ValueRow[]>(
        () => [
            { label: 'On white', value: contrast(color, 'white'), plain: true },
            { label: 'On black', value: contrast(color, 'black'), plain: true },
        ],
        [color],
    );

    const { publish } = operation;
    useEffect(() => {
        publish(rowsReport([...rows, ...contrastRows], `Color ${f.hex}`));
    }, [contrastRows, f.hex, publish, rows]);

    const pickFromScreen = async () => {
        const Ctor = (window as unknown as EyeDropperWindow).EyeDropper;
        if (!Ctor) {
            toast.info('This browser can’t pick colors from the screen — try Chrome or Edge.');
            return;
        }
        try {
            const { sRGBHex } = await new Ctor().open();
            apply({ ...colorFromHex(sRGBHex), alpha: 1 });
        } catch {
            // Cancelled with Esc: nothing to do
        }
    };
    const { r, g, b } = color.rgb;
    const { h, s, l } = color.hsl;
    return (
        <div data-enter-group className={SPLIT}>
            <Panel fill title="Color">
                <div className="grid content-start gap-5 p-4">
                    <label
                        className="relative block h-40 cursor-pointer overflow-hidden rounded-xl border border-slate-200 dark:border-white/10"
                        title="Click to pick a color"
                        style={{
                            backgroundImage:
                                'linear-gradient(45deg,#e2e8f0 25%,transparent 25%),linear-gradient(-45deg,#e2e8f0 25%,transparent 25%),linear-gradient(45deg,transparent 75%,#e2e8f0 75%),linear-gradient(-45deg,transparent 75%,#e2e8f0 75%)',
                            backgroundSize: '16px 16px',
                            backgroundPosition: '0 0,0 8px,8px -8px,-8px 0',
                        }}
                    >
                        <span
                            className="absolute inset-0 transition-colors duration-300"
                            style={{ background: f.rgb }}
                        />
                        <input
                            type="color"
                            aria-label="Pick a color"
                            value={color.hex}
                            onChange={(e) => apply({ ...colorFromHex(e.target.value), alpha })}
                            className="absolute inset-0 size-full cursor-pointer opacity-0"
                        />
                    </label>
                    <div className="flex flex-wrap items-center gap-2">
                        <TextBox
                            label="Color value"
                            icon={PaintBoardIcon}
                            value={typed}
                            onChange={(v) => {
                                setTyped(v);
                                const c = v.trim() ? parseColor(v) : null;
                                if (c) apply(c);
                            }}
                            placeholder="#6366f1, rgb(…), hsl(…), hsv(…), oklch(…)"
                            mono
                            className="sm:max-w-none"
                            invalid={typed.trim() && !typedColor ? 'Not a color' : undefined}
                        />
                        <Button
                            variant="primary"
                            size="sm"
                            className="px-3"
                            onClick={() => void pickFromScreen()}
                        >
                            <HugeiconsIcon icon={ColorPickerIcon} size={14} />
                            Pick from screen
                        </Button>
                    </div>
                    <div className="grid gap-3">
                        <Slider
                            label="Red"
                            value={r}
                            max={255}
                            onChange={(v) => apply({ ...colorFromRgb({ r: v, g, b }), alpha })}
                            track={`linear-gradient(to right, rgb(0 ${g} ${b}), rgb(255 ${g} ${b}))`}
                        />
                        <Slider
                            label="Green"
                            value={g}
                            max={255}
                            onChange={(v) => apply({ ...colorFromRgb({ r, g: v, b }), alpha })}
                            track={`linear-gradient(to right, rgb(${r} 0 ${b}), rgb(${r} 255 ${b}))`}
                        />
                        <Slider
                            label="Blue"
                            value={b}
                            max={255}
                            onChange={(v) => apply({ ...colorFromRgb({ r, g, b: v }), alpha })}
                            track={`linear-gradient(to right, rgb(${r} ${g} 0), rgb(${r} ${g} 255))`}
                        />
                        <Slider
                            label="Hue"
                            value={h}
                            max={360}
                            onChange={(v) => apply({ ...colorFromHsl({ h: v, s, l }), alpha })}
                            track="linear-gradient(to right,#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00)"
                        />
                        <Slider
                            label="Saturation"
                            value={s}
                            max={100}
                            onChange={(v) => apply({ ...colorFromHsl({ h, s: v, l }), alpha })}
                            track={`linear-gradient(to right, hsl(${h} 0% ${l}%), hsl(${h} 100% ${l}%))`}
                        />
                        <Slider
                            label="Lightness"
                            value={l}
                            max={100}
                            onChange={(v) => apply({ ...colorFromHsl({ h, s, l: v }), alpha })}
                            track={`linear-gradient(to right, #000, hsl(${h} ${s}% 50%), #fff)`}
                        />
                        <Slider
                            label="Opacity"
                            value={alpha}
                            max={1}
                            step={0.01}
                            onChange={setAlpha}
                        />
                    </div>
                </div>
            </Panel>
            <Panel
                fill
                title="Formats"
                actions={
                    <ResultActions
                        operation={operation}
                        copyLabel="every format"
                        filename="color.txt"
                    />
                }
            >
                <ValueRows rows={rows} />
                <Section title="Contrast for text">
                    <ValueRows rows={contrastRows} />
                </Section>
            </Panel>
        </div>
    );
}

import { PaintBoardIcon, Tick02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useEffect, useMemo } from 'react';

import {
    colorFromHex,
    DEFAULT_COLOR,
    generatePaletteByMode,
    type ColorState,
    type PaletteMode,
} from '@legacy/color/utils/color-operations';
import { useCopy } from '@/hooks/use-copy';
import { ResultActions } from '@/features/security/components/security-results';
import { Bar, BarSelect, Card, Motion } from '@/features/security/components/security-ui';
import type { Operation } from '@/features/security/components/security-workspace';
import { useHandedInput } from '@/features/library/paste-input';
import { cn } from '@/lib/utils';

import { usePreference } from '../preferences';
import { formats, parseColor } from './color-model';
import { Section, TextBox, ValueRows, type ValueRow } from './kit';

const MODES = [
    { value: 'shades', label: 'Full scale' },
    { value: 'tints', label: 'Tints' },
    { value: 'darker', label: 'Darker shades' },
    { value: 'analogous', label: 'Analogous' },
    { value: 'complementary', label: 'Complementary' },
    { value: 'triadic', label: 'Triadic' },
    { value: 'split-complementary', label: 'Split complementary' },
    { value: 'tetradic', label: 'Tetradic' },
] as const satisfies readonly { value: PaletteMode; label: string }[];

/** A swatch: the color, its hex, and a click to copy it. */
function Swatch({ color }: { color: ColorState }) {
    const { copy, copied } = useCopy();
    const dark = color.hsl.l < 55;
    return (
        <button
            type="button"
            onClick={() => void copy(color.hex, `Copied ${color.hex}`)}
            title={`Copy ${color.hex}`}
            className="sec-tile group flex h-28 flex-col justify-end rounded-xl border border-slate-200 p-3 text-left dark:border-white/10"
            style={{ background: color.hex }}
        >
            <span
                className={cn(
                    'flex items-center gap-1.5 font-mono text-xs font-semibold',
                    dark ? 'text-white' : 'text-slate-900',
                )}
            >
                {copied && <HugeiconsIcon icon={Tick02Icon} size={14} className="sec-pop" />}
                {color.hex}
            </span>
        </button>
    );
}

/** Palette: a base color and a harmony in the bar, the swatches and their values below. */
export default function ColorPalette({ operation }: { operation: Operation }) {
    const [hex, setHex] = usePreference('color.palette.base', DEFAULT_COLOR.hex);
    const [mode, setMode] = usePreference<PaletteMode>('color.palette.mode', 'shades');
    // While a color is half-typed, keep showing the default rather than nonsense
    const base = useMemo(() => parseColor(hex) ?? colorFromHex(DEFAULT_COLOR.hex), [hex]);
    const palette = useMemo(() => generatePaletteByMode(base.hsl, mode), [base, mode]);
    const rows = useMemo<ValueRow[]>(
        () =>
            palette.map((c, i) => {
                const f = formats(c);
                return {
                    label: `${i + 1} · ${f.hex}`,
                    value: f.hex,
                    detail: `${f.rgb} · ${f.hsl}`,
                };
            }),
        [palette],
    );

    useHandedInput(operation.initialInput, hex, (value) => setHex(value.trim()));

    const { publish } = operation;
    useEffect(() => {
        publish({
            cards: rows.map((r) => ({ label: r.label, text: r.value, detail: r.detail })),
            text: palette.map((c) => c.hex).join('\n'),
        });
    }, [palette, publish, rows]);

    return (
        <Card label="Color palette">
            <Bar
                className="gap-x-3"
                actions={
                    <ResultActions
                        operation={operation}
                        copyLabel="all colors"
                        filename="palette.txt"
                    />
                }
            >
                <label
                    className="relative size-9 shrink-0 cursor-pointer overflow-hidden rounded-lg border border-slate-200 dark:border-white/10"
                    title="Pick the base color"
                    style={{ background: base.hex }}
                >
                    <input
                        type="color"
                        aria-label="Base color"
                        value={base.hex}
                        onChange={(e) => setHex(e.target.value)}
                        className="absolute inset-0 size-full cursor-pointer opacity-0"
                    />
                </label>
                <TextBox
                    label="Base color"
                    icon={PaintBoardIcon}
                    value={hex}
                    onChange={(v) => {
                        const c = parseColor(v);
                        setHex(c ? c.hex : v);
                    }}
                    placeholder="#6366f1"
                    mono
                    className="sm:max-w-48"
                    invalid={parseColor(hex) ? undefined : 'Not a color'}
                />
                <BarSelect label="Harmony" value={mode} onChange={setMode} options={MODES} />
            </Bar>
            <Motion
                motionKey={`${base.hex}|${mode}`}
                className="ws-scroll min-h-0 flex-1 overflow-y-auto"
            >
                <div className="sec-cascade grid grid-cols-2 gap-3 p-4 sm:grid-cols-3 md:grid-cols-5">
                    {palette.map((c, i) => (
                        <Swatch key={`${c.hex}-${i}`} color={c} />
                    ))}
                </div>
                <Section title="Values">
                    <ValueRows rows={rows} />
                </Section>
            </Motion>
        </Card>
    );
}

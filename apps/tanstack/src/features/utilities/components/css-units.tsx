import { RulerIcon } from '@hugeicons/core-free-icons';
import { useEffect, useMemo } from 'react';

import {
    convertToAll,
    CSS_UNITS,
    DEFAULT_CONFIG,
    GROUP_LABELS,
    toPx,
} from '@legacy/css-unit/utils/css-unit-operations';
import { CopyChip } from '@/features/json/components/result/cards-view';
import { ResultActions, ToolError } from '@/features/security/components/security-results';
import { Bar, BarSelect, Card, Empty, Motion } from '@/features/security/components/security-ui';
import type { Operation } from '@/features/security/components/security-workspace';
import { cn } from '@/lib/utils';

import { usePreference } from '../preferences';
import { NumberField, rowsReport, TextBox, type ValueRow } from './kit';
import { GroupBand } from './reference-page';

const positive = (n: number, fallback: number) => (Number.isFinite(n) && n > 0 ? n : fallback);
const num = (n: number) => String(parseFloat(n.toFixed(4)));

/** CSS units: a value and its unit in the bar (with the font and viewport sizes), every unit below. */
export default function CssUnits({ operation }: { operation: Operation }) {
    const [input, setInput] = usePreference('css-units.value', '16');
    const [unit, setUnit] = usePreference('css-units.unit', 'px');
    const [root, setRoot] = usePreference('css-units.root', DEFAULT_CONFIG.rootFontSize);
    const [vw, setVw] = usePreference('css-units.vw', DEFAULT_CONFIG.viewportWidth);
    const [vh, setVh] = usePreference('css-units.vh', DEFAULT_CONFIG.viewportHeight);
    const config = useMemo(
        () => ({
            rootFontSize: positive(root, DEFAULT_CONFIG.rootFontSize),
            viewportWidth: positive(vw, DEFAULT_CONFIG.viewportWidth),
            viewportHeight: positive(vh, DEFAULT_CONFIG.viewportHeight),
        }),
        [root, vh, vw],
    );
    const value = parseFloat(input);
    const valid = input.trim() !== '' && Number.isFinite(value);

    const groups = useMemo(() => {
        if (!valid) return [];
        const all = convertToAll(value, unit, config);
        return Object.keys(GROUP_LABELS).map((g) => ({
            name: GROUP_LABELS[g],
            rows: all
                .filter((r) => r.unit.group === g)
                .map<ValueRow>((r) => ({
                    label: r.unit.shortLabel,
                    value: r.formatted,
                    detail: r.unit.label,
                    current: r.unit.id === unit,
                })),
        }));
    }, [config, unit, valid, value]);
    const px = valid ? toPx(value, unit, config) : 0;
    const snippet = valid
        ? [
              {
                  label: 'font-size',
                  value: `font-size: ${num(px / config.rootFontSize)}rem;`,
                  detail: 'scales with the root font',
              },
              { label: 'In pixels', value: `${num(px)}px`, detail: 'fixed' },
          ]
        : [];
    const allRows = useMemo(() => groups.flatMap((g) => g.rows), [groups]);

    const { publish } = operation;
    useEffect(() => {
        publish(
            allRows.length
                ? rowsReport(
                      allRows,
                      `${input.trim()}${unit} at ${config.rootFontSize}px root, ${config.viewportWidth}×${config.viewportHeight} viewport`,
                  )
                : undefined,
        );
    }, [allRows, config, input, publish, unit]);

    return (
        <Card label="CSS unit converter">
            <Bar
                className="gap-x-4 gap-y-2"
                actions={
                    allRows.length > 0 && (
                        <ResultActions operation={operation} filename="css-units.txt" />
                    )
                }
            >
                <TextBox
                    label="Value"
                    icon={RulerIcon}
                    value={input}
                    onChange={setInput}
                    placeholder="16"
                    mono
                    className="sm:max-w-40"
                    invalid={input.trim() && !valid ? 'Not a number' : undefined}
                />
                <BarSelect
                    label="Unit"
                    value={unit}
                    onChange={setUnit}
                    options={CSS_UNITS.map((u) => ({
                        value: u.id,
                        label: `${u.shortLabel} · ${u.label}`,
                    }))}
                />
                <NumberField
                    label="Root font"
                    value={root}
                    onChange={setRoot}
                    min={1}
                    suffix="px"
                    width="w-24"
                />
                <NumberField
                    label="Viewport"
                    value={vw}
                    onChange={setVw}
                    min={1}
                    suffix="px"
                    width="w-24"
                />
                <span className="text-xs text-slate-400">×</span>
                <NumberField
                    label=""
                    value={vh}
                    onChange={setVh}
                    min={1}
                    suffix="px"
                    width="w-24"
                />
            </Bar>
            <Motion
                motionKey={valid ? 'ok' : input.trim() ? 'error' : 'empty'}
                className="ws-scroll min-h-0 flex-1 overflow-y-auto"
            >
                {!input.trim() ? (
                    <Empty
                        task="css-unit-convert"
                        title="Every CSS unit will appear here"
                        onSample={() => setInput('24')}
                    >
                        Type a size in the bar above and pick its unit. Change the root font size or
                        the viewport to match your page.
                    </Empty>
                ) : !valid ? (
                    <div className="p-4">
                        <ToolError message="Type a number, like 16 or 1.5." />
                    </div>
                ) : (
                    <>
                        <SizePreview px={px} />
                        {groups.map((g) => (
                            <section key={g.name} aria-label={g.name}>
                                <GroupBand title={g.name} count={String(g.rows.length)} />
                                <ul className="sec-cascade grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
                                    {g.rows.map((r) => (
                                        <UnitTile key={r.label} row={r} />
                                    ))}
                                </ul>
                            </section>
                        ))}
                        <section aria-label="In your CSS">
                            <GroupBand title="In your CSS" count={String(snippet.length)} />
                            <ul className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2">
                                {snippet.map((r) => (
                                    <li
                                        key={r.label}
                                        className="sec-tile flex items-center gap-3 rounded-xl border border-slate-200 px-4 py-3 dark:border-white/10"
                                    >
                                        <div className="min-w-0 flex-1">
                                            <code className="block truncate font-mono text-sm text-slate-900 dark:text-white">
                                                {r.value}
                                            </code>
                                            <p className="text-xs text-slate-500 dark:text-slate-400">
                                                {r.detail}
                                            </p>
                                        </div>
                                        <CopyChip text={r.value} what={r.label} iconOnly />
                                    </li>
                                ))}
                            </ul>
                        </section>
                    </>
                )}
            </Motion>
        </Card>
    );
}

/** The size on your screen: a ruler bar as long as the value (shrunk to fit when wider). */
function SizePreview({ px }: { px: number }) {
    const shown = Math.max(0, Math.abs(px));
    return (
        <div className="border-b border-slate-200 px-4 py-4 dark:border-white/10">
            <div className="flex items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
                <span>Actual size on this screen</span>
                <span className="font-mono tabular-nums">{num(px)}px</span>
            </div>
            <div className="mt-2 h-8 overflow-hidden">
                <div
                    className="sec-swap h-full max-w-full rounded-md border border-brand-300 bg-brand-100/70 transition-[width] duration-300 dark:border-brand-500/40 dark:bg-brand-500/15"
                    style={{
                        width: shown,
                        // Ticks every 10px, like a ruler
                        backgroundImage:
                            'repeating-linear-gradient(90deg, transparent 0 9px, rgb(0 0 0 / 0.12) 9px 10px)',
                    }}
                />
            </div>
        </div>
    );
}

/** One unit: its value large (the unit dimmed), its name, Copy. The unit you typed in is tinted. */
function UnitTile({ row: r }: { row: ValueRow }) {
    const unit = r.label;
    const number = r.value.endsWith(unit) ? r.value.slice(0, -unit.length) : r.value;
    return (
        <li
            className={cn(
                'sec-tile flex items-start gap-3 rounded-xl border px-4 py-3',
                r.current
                    ? 'border-brand-300 bg-brand-50/50 dark:border-brand-500/40 dark:bg-brand-500/[0.06]'
                    : 'border-slate-200 dark:border-white/10',
            )}
        >
            <div className="min-w-0 flex-1">
                <p className="truncate font-mono text-xl font-semibold text-slate-900 tabular-nums dark:text-white">
                    {number}
                    <span className="ml-0.5 text-sm font-normal text-slate-400">{unit}</span>
                </p>
                <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                    {r.detail}
                    {r.current && ' · your value'}
                </p>
            </div>
            <CopyChip text={r.value} what={r.value} iconOnly />
        </li>
    );
}

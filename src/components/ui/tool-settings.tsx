import { Cursor01Icon, Upload04Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { Fragment, useState, type ReactNode } from 'react';

import { useHydrated } from '@/hooks/use-hydrated';
import { useToolValues, type ToolValue, type ToolValues } from '@/hooks/use-tool-values';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { useChosenFiles } from '@/stores/chosen-files';
import { bizDoc } from '@/lib/biz-doc';
import { calcResult } from '@/lib/calc-results';
import { cn } from '@/lib/utils';

import { Checkbox } from '@/components/ui/checkbox';
import { CodeBlock, CopyButton, Token } from '@/components/ui/code';
import { ColorField } from '@/components/ui/design';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { SearchSelect } from '@/components/ui/search-select';
import { Textarea } from '@/components/ui/textarea';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import {
    isSegmented,
    pretty,
    segmentedFitsRow,
    valueText,
    type SettingField,
} from '@/lib/tool-settings';

function savedValue(field: SettingField, ctx: ToolValues | null) {
    return ctx && field.key in ctx.values ? ctx.values[field.key] : field.i;
}

type Place = 'strip' | 'panel' | 'form';

function Control({ field, place }: { field: SettingField; place: Place }) {
    const ctx = useToolValues();
    const value = valueText(savedValue(field, ctx));
    const set = (next: ToolValue) => ctx?.set(field.key, next);
    if (isSegmented(field)) {
        const choices = field.c ?? [];
        return (
            <ToggleGroup
                type="single"
                value={choices.includes(value) ? value : choices[0]}
                onValueChange={(next) => {
                    if (next) set(next);
                }}
                aria-label={field.l}
            >
                {choices.map((choice) => (
                    <ToggleGroupItem key={choice} value={choice}>
                        {pretty(choice)}
                    </ToggleGroupItem>
                ))}
            </ToggleGroup>
        );
    }
    if (field.k === 'choice') {
        const choices = field.c?.length ? field.c : [value || '—'];
        return choices.length > 7 ? (
            <SearchSelect
                label={field.l}
                full={place !== 'strip'}
                value={choices.includes(value) ? value : choices[0]}
                onValueChange={set}
                options={choices.map((choice) => ({ value: choice, label: pretty(choice) }))}
            />
        ) : (
            <Select value={choices.includes(value) ? value : choices[0]} onValueChange={set}>
                <SelectTrigger
                    aria-label={field.l}
                    className={place === 'strip' ? undefined : 'w-full min-w-[120px]'}
                >
                    <SelectValue />
                </SelectTrigger>
                <SelectContent>
                    {choices.map((choice) => (
                        <SelectItem key={choice} value={choice}>
                            {pretty(choice)}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
        );
    }
    if (field.k === 'color') return <ColorControl field={field} start={value || '#21804f'} />;
    if (field.k === 'multiline' || field.k === 'list')
        return (
            <Textarea
                aria-label={field.l}
                defaultValue={value}
                placeholder="…"
                rows={2}
                onChange={(event) => set(event.target.value)}
            />
        );
    if (field.k === 'file') return <FileControl field={field} />;
    if (field.k === 'password')
        return (
            <Input
                type="password"
                tone="secret"
                aria-label={field.l}
                defaultValue={value}
                width={place === 'strip' ? 'wide' : 'full'}
                onChange={(event) => set(event.target.value)}
            />
        );
    const min = Number(field.min);
    const max = Number(field.max);
    if (
        field.k === 'number' &&
        place !== 'strip' &&
        Number.isFinite(min) &&
        Number.isFinite(max) &&
        max > min &&
        max - min <= 1000
    )
        return <RangeControl field={field} min={min} max={max} />;
    return (
        <span className="inline-flex items-center gap-1.5">
            <SyncedInput field={field} place={place} />
            {field.u ? <span className="text-xs text-muted-foreground">{field.u}</span> : null}
        </span>
    );
}

function SyncedInput({ field, place }: { field: SettingField; place: Place }) {
    const ctx = useToolValues();
    const current = ctx && field.key in ctx.values ? ctx.values[field.key] : field.i;
    const [draft, setDraft] = useState(valueText(current));
    const [seen, setSeen] = useState(current);
    if (!Object.is(current, seen)) {
        setSeen(current);
        const parsed = field.k === 'number' ? Number(draft) : draft;
        if (!Object.is(parsed, current)) setDraft(valueText(current));
    }
    return (
        <Input
            aria-label={field.l}
            inputMode={field.k === 'number' ? 'numeric' : undefined}
            value={draft}
            placeholder={ctx?.hints?.[field.key] ?? (field.k === 'number' ? '0' : 'Type here')}
            width={place === 'strip' && field.k !== 'number' ? 'wide' : 'full'}
            className={
                field.k === 'number' && place !== 'form'
                    ? 'w-11 flex-none px-1 text-center tabular-nums'
                    : undefined
            }
            onChange={(event) => {
                setDraft(event.target.value);
                ctx?.set(
                    field.key,
                    field.k === 'number' ? Number(event.target.value) : event.target.value,
                );
            }}
        />
    );
}

function RangeControl({ field, min, max }: { field: SettingField; min: number; max: number }) {
    const ctx = useToolValues();
    const start = Number(savedValue(field, ctx));
    const [at, setAt] = useState(Number.isFinite(start) ? start : min);
    const move = (next: number) => {
        if (!Number.isFinite(next)) return;
        const clamped = Math.min(max, Math.max(min, next));
        setAt(clamped);
        ctx?.set(field.key, clamped);
    };
    return (
        <span className="flex w-full items-center gap-2">
            <Slider
                aria-label={field.l}
                min={min}
                max={max}
                value={[at]}
                onValueChange={(next) => move(next[0] ?? min)}
                className="w-auto min-w-[90px] flex-1"
            />
            <Input
                aria-label={`${field.l} value`}
                value={String(at)}
                inputMode="numeric"
                onChange={(event) => move(Number(event.target.value))}
                className="w-11 flex-none px-1 text-center tabular-nums"
            />
            {field.u ? <span className="text-xs text-muted-foreground">{field.u}</span> : null}
        </span>
    );
}

function ColorControl({ field, start }: { field: SettingField; start: string }) {
    const ctx = useToolValues();
    const [color, setColor] = useState(/^#[0-9a-f]{6}$/i.test(start) ? start : '#21804f');
    return (
        <ColorField
            label={field.l}
            color={color}
            outlined
            onChange={(next) => {
                setColor(next);
                ctx?.set(field.key, next);
            }}
        />
    );
}

function FileControl({ field }: { field: SettingField }) {
    const identity = useToolIdentity();
    const key = `${identity?.id ?? 'tool'}:${field.key}`;
    const chosen = useChosenFiles((state) => state.files[key]);
    const name = !chosen?.length
        ? null
        : chosen.length === 1
          ? (chosen[0]?.name ?? null)
          : `${chosen.length} files`;
    return (
        <label className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-lg border border-border-strong bg-card px-2.5 text-sm font-medium [&>svg]:size-[17px]">
            <HugeiconsIcon icon={Upload04Icon} />
            {name ?? 'Choose a file'}
            {field.u && !name ? (
                <span className="text-xs font-normal text-muted-foreground">{field.u}</span>
            ) : null}
            <input
                type="file"
                className="sr-only"
                multiple
                aria-label={field.l}
                onChange={(event) =>
                    useChosenFiles.getState().choose(key, [...(event.target.files ?? [])])
                }
            />
        </label>
    );
}

function SettingControl({ field, place }: { field: SettingField; place: Place }) {
    const ctx = useToolValues();
    const hydrated = useHydrated();
    if (field.k === 'switch') {
        const saved = savedValue(field, ctx);
        const on = saved === true || saved === 'On' || saved === 'true';
        return (
            <label
                data-setting={field.key}
                data-kind={field.k}
                className="inline-flex cursor-pointer items-center gap-2"
            >
                <Checkbox
                    key={String(hydrated)}
                    defaultChecked={on}
                    onCheckedChange={(checked) => ctx?.set(field.key, checked === true)}
                />
                {field.l}
            </label>
        );
    }
    if (field.k === 'color' && place !== 'strip')
        return (
            <label
                data-setting={field.key}
                data-kind={field.k}
                className="flex min-h-7 items-center justify-between gap-2"
            >
                <span className="text-xs text-muted-foreground">{field.l}</span>
                <Control key={String(hydrated)} field={field} place={place} />
            </label>
        );
    if (place === 'strip')
        return (
            <label
                data-setting={field.key}
                data-kind={field.k}
                className="inline-flex items-center gap-1.5"
            >
                {field.l}
                <Control key={String(hydrated)} field={field} place={place} />
            </label>
        );
    const min = Number(field.min);
    const max = Number(field.max);
    const range =
        field.k === 'number' &&
        Number.isFinite(min) &&
        Number.isFinite(max) &&
        max > min &&
        max - min <= 1000;
    const tall =
        ['multiline', 'list', 'file', 'textarea'].includes(field.k) ||
        (field.k === 'text' && Number(field.max ?? 0) > 80);
    const Row = isSegmented(field) ? 'div' : 'label';
    const group = isSegmented(field) ? { role: 'group', 'aria-label': field.l } : {};
    if (place === 'panel' && !range && !tall && (!isSegmented(field) || segmentedFitsRow(field)))
        return (
            <Row
                {...group}
                data-setting={field.key}
                data-kind={field.k}
                className={cn(
                    'flex min-h-7 items-center justify-between gap-2 [&_[data-slot=select-trigger]]:w-36! [&_[data-slot=select-trigger]]:min-w-0!',
                    field.k === 'password' ? '' : '[&_[data-slot=input]:not(.w-11)]:w-36!',
                )}
            >
                <span className="text-xs text-muted-foreground">{field.l}</span>
                <Control key={String(hydrated)} field={field} place={place} />
            </Row>
        );
    if (place === 'panel' && range)
        return (
            <Row
                {...group}
                data-setting={field.key}
                data-kind={field.k}
                className="flex min-h-7 items-center gap-3 [&_[data-slot=slider]]:min-w-12! [&>span:last-child]:min-w-0 [&>span:last-child]:flex-1"
            >
                <span className="shrink-0 text-xs text-muted-foreground">{field.l}</span>
                <Control key={String(hydrated)} field={field} place={place} />
            </Row>
        );
    return (
        <Row
            {...group}
            data-setting={field.key}
            data-kind={field.k}
            className="grid gap-1 [&>span:first-child]:text-xs [&>span:first-child]:text-muted-foreground"
        >
            <span>{field.l}</span>
            <Control key={String(hydrated)} field={field} place={place} />
        </Row>
    );
}

function SettingsNote({ icon, children }: { icon?: IconSvgElement; children: ReactNode }) {
    return (
        <span className="inline-flex items-center gap-1.5 text-muted-foreground [&>svg]:size-[17px]">
            {icon ? <HugeiconsIcon icon={icon} /> : null}
            {children}
        </span>
    );
}

function CanvasHint({ children }: { children: ReactNode }) {
    return <SettingsNote icon={Cursor01Icon}>On the canvas: {children}</SettingsNote>;
}

function ToolFormFields({
    needed,
    optional,
    empty,
    panel = false,
    limit = 12,
}: {
    needed: SettingField[];
    optional: SettingField[];
    empty: boolean;
    panel?: boolean;
    limit?: number;
}) {
    const ctx = useToolValues();
    const filled = (key: string) => valueText(ctx?.values[key]).trim() !== '';
    return (
        <>
            {!panel && needed.length ? (
                <span className="flex items-center gap-2">
                    <b className="text-[13px] font-semibold">Needed</b>
                    <span className="text-xs text-muted-foreground">
                        {needed.filter((field) => filled(field.key)).length} of {needed.length} done
                    </span>
                </span>
            ) : null}
            {needed.map((field) => (
                <SettingControl key={field.key} field={field} place={panel ? 'panel' : 'form'} />
            ))}
            {!panel && optional.length ? (
                <span
                    className={
                        needed.length
                            ? 'flex items-center gap-2 border-t border-border pt-2.5'
                            : 'flex items-center gap-2'
                    }
                >
                    <b className="text-[13px] font-semibold">
                        {needed.length ? 'Optional' : 'Settings'}
                    </b>
                    {needed.length ? (
                        <span className="text-xs text-muted-foreground">
                            set to sensible values
                        </span>
                    ) : null}
                </span>
            ) : null}
            {optional.slice(0, limit).map((field) => (
                <SettingControl key={field.key} field={field} place={panel ? 'panel' : 'form'} />
            ))}
            {!panel && optional.length > limit ? (
                <span className="text-muted-foreground">
                    {optional.length - limit} more in the same list
                </span>
            ) : null}
            {!panel && empty ? (
                <span className="text-muted-foreground">
                    Paste or type the input; this tool has no settings.
                </span>
            ) : null}
        </>
    );
}

function ToolFormSettings({
    needed,
    optional,
    empty,
}: {
    needed: SettingField[];
    optional: SettingField[];
    empty: boolean;
}) {
    return <ToolFormFields needed={needed} optional={optional} empty={empty} panel />;
}

function ToolForm({
    phone,
    width,
    needed,
    optional,
    empty,
    result,
    settingsRight = false,
}: {
    phone: boolean;
    width: number;
    needed: SettingField[];
    optional: SettingField[];
    empty: boolean;
    result: ReactNode;
    settingsRight?: boolean;
}) {
    const form = (
        <div
            data-form
            className={
                phone
                    ? 'grid flex-none content-start gap-3 bg-card p-5'
                    : width === 300
                      ? `grid w-[300px] flex-none content-start gap-3 overflow-y-auto bg-card p-5 ${settingsRight ? 'border-l' : 'border-r'} border-border`
                      : `grid w-[360px] flex-none content-start gap-3 overflow-y-auto bg-card p-5 ${settingsRight ? 'border-l' : 'border-r'} border-border`
            }
        >
            <ToolFormFields
                needed={needed}
                optional={optional}
                empty={empty}
                limit={phone ? 6 : 12}
            />
        </div>
    );
    return phone ? (
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
            {result}
            {form}
        </div>
    ) : settingsRight ? (
        <div className="flex min-h-0 flex-1">{result}</div>
    ) : (
        <div className="flex min-h-0 flex-1">
            {form}
            {result}
        </div>
    );
}

function FormResult({
    outputs,
    phone,
    children,
}: {
    outputs?: string[];
    phone: boolean;
    children?: ReactNode;
}) {
    const ctx = useToolValues();
    const identity = useToolIdentity();
    const values = Object.fromEntries(
        (ctx?.fields ?? []).map((field) => [field.key, ctx?.values[field.key] ?? field.i]),
    );
    const result = identity ? calcResult(identity.id, values) : undefined;
    return (
        <div className="grid flex-1 content-start gap-2.5 bg-card p-5">
            <span className="text-xs font-semibold text-muted-foreground uppercase">Result</span>
            <span
                className={cn(
                    'font-bold tracking-[-0.02em] break-words',
                    phone ? 'text-[22px]' : 'text-[28px]',
                    result ? 'text-foreground' : 'text-muted-foreground',
                )}
            >
                {result?.value ?? 'Updates as you type'}
            </span>
            {result?.detail ? <span className="text-muted-foreground">{result.detail}</span> : null}
            {children}
            {result?.rows?.length ? (
                <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 rounded-lg border border-border bg-canvas p-3">
                    {result.rows.map(([label, value]) => (
                        <Fragment key={label}>
                            <dt className="text-muted-foreground">{label}</dt>
                            <dd className="m-0 font-mono text-[12.5px] break-all">{value}</dd>
                        </Fragment>
                    ))}
                </dl>
            ) : null}
            {!result && outputs?.length ? (
                <span className="text-muted-foreground">{outputs.join(' · ')}</span>
            ) : null}
            <CopyButton
                label="Copy result"
                text={
                    result
                        ? [
                              result.value,
                              result.detail,
                              ...(result.rows ?? []).map(([label, value]) => `${label}: ${value}`),
                          ]
                              .filter(Boolean)
                              .join('\n')
                        : outputs?.join('\n')
                }
            />
        </div>
    );
}

function SettingsCode() {
    const ctx = useToolValues();
    const fields = (ctx?.fields ?? []).filter(
        (field) =>
            field.k !== 'button' && field.k !== 'file' && field.k !== 'canvas' && !field.view,
    );
    const shown = (field: SettingField) => {
        const value = ctx?.values[field.key] ?? field.i;
        if (value !== undefined && value !== '') return valueText(value);
        if (field.k === 'color') return '#21804f';
        if (field.k === 'number') return String(field.min ?? 0);
        if (field.k === 'switch') return 'false';
        if (field.c?.length) return field.c[0];
        return '""';
    };
    return (
        <CodeBlock
            wrap
            boxed
            numbered={false}
            lines={fields.map((field) => (
                <>
                    --{field.key}: <Token kind="number">{shown(field)}</Token>;
                </>
            ))}
        />
    );
}

function CodeResult({ name }: { name: string }) {
    return (
        <div className="grid flex-1 content-start gap-2 bg-card p-5">
            <span className="flex items-center">
                <span className="text-xs font-semibold text-muted-foreground uppercase">
                    Result
                </span>
                <span className="ml-auto">
                    <CopyButton text={name} />
                </span>
            </span>
            <pre className="m-0 rounded-lg border border-border bg-canvas p-3 font-mono text-[12.5px] leading-[1.7] whitespace-pre-wrap">
                {name}
                {'\n'}
                <span className="text-muted-foreground">
                    … output updates as you change the settings
                </span>
            </pre>
        </div>
    );
}

function PaperResult({ title, phone }: { title: string; phone: boolean }) {
    const ctx = useToolValues();
    const doc = bizDoc(ctx?.fields ?? [], (key) =>
        ctx && key in ctx.values
            ? ctx.values[key]
            : ctx?.fields.find((field) => field.key === key)?.i,
    );
    const row = 'flex justify-between gap-3';
    return (
        <div
            className={
                phone
                    ? 'grid h-[230px] flex-none items-start justify-items-center overflow-hidden bg-canvas p-3.5'
                    : 'grid flex-1 items-start justify-items-center overflow-hidden bg-canvas p-6'
            }
        >
            <div
                className={
                    phone
                        ? 'grid aspect-[0.77] w-[62%] content-start gap-3 overflow-hidden rounded bg-white p-[26px] text-[11px] text-[#172033] shadow-[0_8px_28px_rgb(0_0_0/0.12)]'
                        : 'grid aspect-[0.77] w-[min(440px,90%)] content-start gap-3 overflow-hidden rounded bg-white p-[26px] text-[11px] text-[#172033] shadow-[0_8px_28px_rgb(0_0_0/0.12)]'
                }
            >
                <span className={row}>
                    <b className="text-lg">{title}</b>
                    <span className="text-right break-all text-[#5b6475]">
                        {[doc.number || 'No number', doc.date || 'No date'].join(' · ')}
                    </span>
                </span>
                <div className={cn(row, 'text-[#5b6475]')}>
                    {[
                        [doc.fromLabel, doc.from],
                        [doc.toLabel, doc.to],
                    ].map(([label, value], index) => (
                        <span
                            key={label}
                            className={cn('min-w-0 break-words', index && 'text-right')}
                        >
                            {label}
                            <br />
                            <b className={value ? 'text-[#172033]' : 'text-[#b26b00]'}>
                                {value || 'needed'}
                            </b>
                        </span>
                    ))}
                </div>
                {doc.extras.map((line) => (
                    <span key={line.label} className={cn(row, 'text-[#5b6475]')}>
                        {line.label}
                        <span className="min-w-0 text-right break-words text-[#172033]">
                            {line.value}
                        </span>
                    </span>
                ))}
                <div className="grid gap-1.5 border-t border-[#dde2ea] pt-2">
                    {doc.lines.length ? (
                        doc.lines.map((line, index) => (
                            <span key={index} className={row}>
                                <span className="min-w-0 break-words">{line.label}</span>
                                <span className="tabular-nums">{line.value}</span>
                            </span>
                        ))
                    ) : (
                        <span className="text-[#b26b00]">
                            Items needed: one per line as {doc.columns.join(' | ')}
                        </span>
                    )}
                </div>
                <div className="grid gap-1 border-t border-[#dde2ea] pt-2">
                    {doc.totals.map((line) => (
                        <span key={line.label} className={cn(row, 'text-[#5b6475]')}>
                            {line.label}
                            <span className="tabular-nums">{line.value}</span>
                        </span>
                    ))}
                    {doc.total ? (
                        <b className={cn(row, 'text-[13px]')}>
                            {doc.total.label}
                            <span className="tabular-nums">{doc.total.value}</span>
                        </b>
                    ) : null}
                </div>
            </div>
        </div>
    );
}

export {
    CanvasHint,
    CodeResult,
    FormResult,
    PaperResult,
    SettingControl,
    SettingsCode,
    SettingsNote,
    ToolForm,
    ToolFormSettings,
};

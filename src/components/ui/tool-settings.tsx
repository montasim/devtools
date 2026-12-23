import { Add01Icon, Cancel01Icon, Cursor01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { Fragment, useState, type ReactNode } from 'react';

import { useHydrated } from '@/hooks/use-hydrated';
import { useToolValues, type ToolValue, type ToolValues } from '@/hooks/use-tool-values';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { useChosenFiles } from '@/stores/chosen-files';
import { calcResult, missingFields } from '@/lib/calc-results';
import { readStops, withNewStop, writeStops, type GradientStop } from '@/lib/gradient-stops';
import { cn } from '@/lib/utils';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { CodeBlock, CopyButton, Token } from '@/components/ui/code';
import { DataTable } from '@/components/ui/data-table';
import { ColorField } from '@/components/ui/design';
import { FileImportMenu } from '@/components/ui/file-import-menu';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { ResultEmpty } from '@/components/ui/result-empty';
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
    if (field.k === 'stops') return <StopsControl value={value} set={set} />;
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
    const first = Number.isFinite(start) ? start : min;
    const [own, setOwn] = useState(first);
    const at = ctx ? first : own;
    const move = (next: number) => {
        if (!Number.isFinite(next)) return;
        const clamped = Math.min(max, Math.max(min, next));
        setOwn(clamped);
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
    const first = /^#[0-9a-f]{6}$/i.test(start) ? start : '#21804f';
    const [own, setOwn] = useState(first);
    return (
        <ColorField
            label={field.l}
            color={ctx ? first : own}
            outlined
            onChange={(next) => {
                setOwn(next);
                ctx?.set(field.key, next);
            }}
        />
    );
}

function StopsControl({ value, set }: { value: string; set: (next: string) => void }) {
    const stops = readStops(value);
    const save = (next: GradientStop[]) => set(writeStops(next));
    const change = (index: number, part: Partial<GradientStop>) =>
        save(stops.map((stop, i) => (i === index ? { ...stop, ...part } : stop)));
    return (
        <span className="grid w-full gap-1.5">
            {stops.map((stop, index) => (
                <span key={index} className="flex items-center gap-1.5">
                    <ColorField
                        label={`Colour ${index + 1}`}
                        color={stop.color}
                        outlined
                        onChange={(color) => change(index, { color })}
                    />
                    <Input
                        aria-label={`Position ${index + 1}`}
                        inputMode="numeric"
                        value={String(stop.at)}
                        onChange={(event) => {
                            const at = Number(event.target.value);
                            if (Number.isFinite(at))
                                change(index, { at: Math.min(100, Math.max(0, at)) });
                        }}
                        className="ml-auto w-11 flex-none px-1 text-center tabular-nums"
                    />
                    <span className="text-xs text-muted-foreground">%</span>
                    <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Remove colour ${index + 1}`}
                        disabled={stops.length < 3}
                        onClick={() => save(stops.filter((_, i) => i !== index))}
                    >
                        <HugeiconsIcon icon={Cancel01Icon} />
                    </Button>
                </span>
            ))}
            <Button
                variant="dashed"
                size="field"
                className="justify-self-start"
                onClick={() => save(withNewStop(stops))}
            >
                <HugeiconsIcon icon={Add01Icon} />
                Add colour
            </Button>
        </span>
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
        <span className="inline-flex items-center gap-1.5">
            <FileImportMenu
                onFiles={(files) => useChosenFiles.getState().choose(key, files)}
                multiple
                label={name ?? 'Choose a file'}
                title={`Open ${field.l} from a web address`}
                variant="outline"
                size="field"
            />
            {field.u && !name ? (
                <span className="text-xs font-normal text-muted-foreground">{field.u}</span>
            ) : null}
        </span>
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
                    {...(ctx ? { checked: on } : { defaultChecked: on })}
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
    const several = isSegmented(field) || field.k === 'stops';
    const Row = several ? 'div' : 'label';
    const group = several ? { role: 'group', 'aria-label': field.l } : {};
    if (place === 'strip')
        return (
            <Row
                {...group}
                data-setting={field.key}
                data-kind={field.k}
                className="inline-flex items-center gap-1.5"
            >
                {field.l}
                <Control key={String(hydrated)} field={field} place={place} />
            </Row>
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
        ['multiline', 'list', 'file', 'textarea', 'stops'].includes(field.k) ||
        (field.k === 'text' && Number(field.max ?? 0) > 80);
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
    const missing = missingFields(ctx?.fields ?? [], values);
    const hydrated = useHydrated();
    const result =
        hydrated && identity && !missing.length ? calcResult(identity.id, values) : undefined;
    if (missing.length)
        return (
            <ResultEmpty
                title="The result will appear here"
                hint={`Enter ${missing.map((label) => label.toLowerCase()).join(', ')}`}
            />
        );
    return (
        <div className="grid flex-1 content-start gap-2.5 bg-card p-5">
            <span
                data-copy="skip"
                className="text-xs font-semibold text-muted-foreground uppercase"
            >
                Result
            </span>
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
            {result?.table ? (
                <DataTable separated columns={result.table.columns} rows={result.table.rows} />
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

export {
    CanvasHint,
    CodeResult,
    FormResult,
    SettingControl,
    SettingsCode,
    SettingsNote,
    ToolForm,
    ToolFormSettings,
};

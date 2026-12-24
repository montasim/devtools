import { Add01Icon, Cancel01Icon, Cursor01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { Fragment, useState, type ReactNode } from 'react';

import { firstNow } from '@/lib/first-paint';
import { useHydrated } from '@/hooks/use-hydrated';
import { useToolValues, type ToolValue, type ToolValues } from '@/hooks/use-tool-values';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { useChosenFiles } from '@/stores/chosen-files';
import { calcResult, missingFields, type CalcResult } from '@/lib/calc-results';
import { readStops, withNewStop, writeStops, type GradientStop } from '@/lib/gradient-stops';
import { cn } from '@/lib/utils';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { CodeBlock, CopyButton, Token } from '@/components/ui/code';
import { DataTable } from '@/components/ui/data-table';
import { ColorField } from '@/components/ui/design';
import { FileImportMenu } from '@/components/ui/file-import-menu';
import { FormGroup, FormHeading } from '@/components/ui/form-fields';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { ResultEmpty } from '@/components/ui/result-empty';
import { ValueSkeleton } from '@/components/ui/skeleton';
import { SearchSelect } from '@/components/ui/search-select';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { currentChoice } from '@/lib/american-units';
import { ValidInput } from '@/components/ui/valid-input';
import { isDone, isNeeded } from '@/lib/field-rules';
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

function Control({ field, place, needed }: { field: SettingField; place: Place; needed: boolean }) {
    const ctx = useToolValues();
    const value = currentChoice(field.c, valueText(savedValue(field, ctx)));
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
            <ValidInput
                field={field}
                value={savedValue(field, ctx)}
                onSave={set}
                needed={needed}
                multiline
                placeholder={ctx?.hints?.[field.key]}
            />
        );
    if (field.k === 'file') return <FileControl field={field} />;
    if (field.k === 'stops') return <StopsControl value={value} set={set} />;
    if (field.k === 'password')
        return (
            <ValidInput
                field={field}
                value={savedValue(field, ctx)}
                onSave={set}
                needed={needed}
                placeholder={ctx?.hints?.[field.key]}
                type="password"
                {...(needed && !value ? {} : { tone: 'secret' as const })}
                width={place === 'strip' ? 'wide' : 'full'}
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
    const number = field.k === 'number';
    return (
        <ValidInput
            field={field}
            value={savedValue(field, ctx)}
            onSave={set}
            needed={needed}
            inputMode={number ? 'decimal' : undefined}
            placeholder={ctx?.hints?.[field.key]}
            width={place === 'strip' && !number ? 'wide' : 'full'}
            className={
                number && place !== 'form'
                    ? cn(
                          'flex-none px-1 text-center tabular-nums',
                          valueText(field.i) === '' ? 'w-20' : 'w-11',
                      )
                    : undefined
            }
            layout={(input) => (
                <span className="inline-flex items-center gap-1.5">
                    {input}
                    {field.u ? (
                        <span className="text-xs text-muted-foreground">{field.u}</span>
                    ) : null}
                </span>
            )}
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
        <ValidInput
            field={field}
            value={at}
            onSave={(next) => {
                if (next !== '') move(Number(next));
            }}
            aria-label={`${field.l} value`}
            inputMode="decimal"
            className="w-11 flex-none px-1 text-center tabular-nums"
            layout={(input) => (
                <span className="flex w-full items-center gap-2">
                    <Slider
                        aria-label={field.l}
                        min={min}
                        max={max}
                        value={[at]}
                        onValueChange={(next) => move(next[0] ?? min)}
                        className="w-auto min-w-[90px] flex-1"
                    />
                    {input}
                    {field.u ? (
                        <span className="text-xs text-muted-foreground">{field.u}</span>
                    ) : null}
                </span>
            )}
        />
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
                <span key={index} className="flex flex-wrap items-center gap-1.5">
                    <ColorField
                        label={`Color ${index + 1}`}
                        color={stop.color}
                        outlined
                        onChange={(color) => change(index, { color })}
                    />
                    <ValidInput
                        field={{
                            key: 'at',
                            l: `Position ${index + 1}`,
                            k: 'number',
                            i: 0,
                            min: 0,
                            max: 100,
                        }}
                        inputMode="numeric"
                        value={stop.at}
                        onSave={(at) => {
                            if (typeof at === 'number') change(index, { at });
                        }}
                        className="ml-auto w-11 flex-none px-1 text-center tabular-nums"
                    />
                    <span className="text-xs text-muted-foreground">%</span>
                    <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Remove color ${index + 1}`}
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
                Add color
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
    const identity = useToolIdentity();
    const hydrated = useHydrated();
    const needed = isNeeded(field, identity?.pageType ?? '', ctx?.fields, ctx?.values);
    if (field.k === 'switch') {
        const saved = savedValue(field, ctx);
        const on = saved === true || saved === 'On' || saved === 'true';
        return (
            <label
                data-setting={field.key}
                data-kind={field.k}
                className="inline-flex cursor-pointer items-center gap-2 phone:min-h-9"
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
                <Control key={String(hydrated)} field={field} place={place} needed={needed} />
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
                <Control key={String(hydrated)} field={field} place={place} needed={needed} />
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
        (['text', 'password'].includes(field.k) && field.l.length > 24);
    if (place === 'panel' && !range && !tall && (!isSegmented(field) || segmentedFitsRow(field)))
        return (
            <Row
                {...group}
                data-setting={field.key}
                data-kind={field.k}
                className={cn(
                    'flex min-h-7 items-center justify-between gap-2 has-[[data-slot=field-problem]]:flex-wrap [&_[data-slot=select-trigger]]:w-auto! [&_[data-slot=select-trigger]]:min-w-44! [&>span:first-child]:shrink-0 [&>span:last-child]:min-w-0',
                    field.k === 'password'
                        ? '[&>span:last-child]:w-44'
                        : '[&_[data-slot=input]]:max-w-full [&_[data-slot=input]:not(.w-11)]:w-44!',
                )}
            >
                <span className="text-xs text-muted-foreground">{field.l}</span>
                <Control key={String(hydrated)} field={field} place={place} needed={needed} />
            </Row>
        );
    if (place === 'panel' && range)
        return (
            <Row
                {...group}
                data-setting={field.key}
                data-kind={field.k}
                className="flex min-h-7 items-center gap-x-3 has-[[data-slot=field-problem]]:flex-wrap [&_[data-slot=slider]]:min-w-12! [&>span:nth-child(2)]:w-auto [&>span:nth-child(2)]:min-w-0 [&>span:nth-child(2)]:flex-1"
            >
                <span className="shrink-0 text-xs text-muted-foreground">{field.l}</span>
                <Control key={String(hydrated)} field={field} place={place} needed={needed} />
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
            <Control key={String(hydrated)} field={field} place={place} needed={needed} />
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

function SettingFields({
    fields,
    place = 'panel',
    render,
}: {
    fields: SettingField[];
    place?: 'panel' | 'form';
    render?: (field: SettingField) => ReactNode;
}) {
    const ctx = useToolValues();
    const identity = useToolIdentity();
    const required = (field: SettingField) =>
        isNeeded(field, identity?.pageType ?? '', ctx?.fields, ctx?.values);
    const needed = fields.filter(required);
    const optional = fields.filter((field) => !required(field));
    const done = needed.filter((field) => isDone(field, savedValue(field, ctx))).length;
    const show = (field: SettingField) => (
        <Fragment key={field.key}>
            {render?.(field) ?? <SettingControl field={field} place={place} />}
        </Fragment>
    );
    return (
        <>
            {needed.length ? (
                <>
                    <FormHeading
                        title="Needed"
                        detail={`${done} of ${needed.length} done`}
                        progress={(done / needed.length) * 100}
                    />
                    {needed.map(show)}
                </>
            ) : null}
            {optional.length ? (
                <FormGroup>
                    <FormHeading title="Optional" detail="change only what you need" />
                    {optional.map(show)}
                </FormGroup>
            ) : null}
        </>
    );
}

function ToolForm({
    phone,
    width,
    fields,
    result,
    settingsRight = false,
}: {
    phone: boolean;
    width: number;
    fields: SettingField[];
    result: ReactNode;
    settingsRight?: boolean;
}) {
    const ctx = useToolValues();
    const pageType = useToolIdentity()?.pageType ?? '';
    const asks = fields.some((field) => isNeeded(field, pageType, ctx?.fields, ctx?.values));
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
            <SettingFields fields={fields} place="form" />
            {fields.length ? null : (
                <span className="text-muted-foreground">
                    Paste or type the input; this tool has no settings.
                </span>
            )}
        </div>
    );
    return phone ? (
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
            {asks ? form : result}
            {asks ? result : form}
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
    given,
    waiting,
    children,
}: {
    outputs?: string[];
    phone: boolean;
    given?: CalcResult;
    waiting?: boolean;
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
        given ??
        (identity && !missing.length
            ? calcResult(identity.id, hydrated ? values : { ...values, now: firstNow() })
            : undefined);
    const drawn = (text: string) => (waiting ? <ValueSkeleton like={text} /> : text);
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
                    given && 'tabular-nums',
                )}
            >
                {result ? drawn(result.value) : 'Updates as you type'}
            </span>
            {result?.detail ? (
                <span className="text-muted-foreground">{drawn(result.detail)}</span>
            ) : null}
            {children}
            {result?.rows?.length ? (
                <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 rounded-lg border border-border bg-canvas p-3">
                    {result.rows.map(([label, value]) => (
                        <Fragment key={label}>
                            <dt className="text-muted-foreground">{label}</dt>
                            <dd className="m-0 font-mono text-[12.5px] break-all">
                                {drawn(value)}
                            </dd>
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
            <div className="-ml-2">
                <CopyButton
                    label="Copy result"
                    text={
                        result
                            ? [
                                  result.value,
                                  result.detail,
                                  ...(result.rows ?? []).map(
                                      ([label, value]) => `${label}: ${value}`,
                                  ),
                              ]
                                  .filter(Boolean)
                                  .join('\n')
                            : outputs?.join('\n')
                    }
                />
            </div>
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
    SettingFields,
    SettingsCode,
    SettingsNote,
    ToolForm,
};

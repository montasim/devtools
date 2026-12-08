import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Setting } from '@/features/design/setting';
import { canvasAt, encodeCanvas } from '@/features/image/browser-canvas';
import { useImageUrl } from '@/features/image/image-viewer';
import { CopyChip } from '@/features/json/components/result/cards-view';
import { downloadFile } from '@/features/security/components/local-file-page';
import { ToolError } from '@/features/security/components/security-results';
import { Empty, Motion, Panel, SplitDownload } from '@/features/security/components/security-ui';
import type { Operation } from '@/features/security/components/security-workspace';
import { WorkSkeleton } from '@/features/security/components/skeletons';
import { ValueRows } from '@/features/utilities/components/kit';
import { ClockPage } from './clock-page';
import { runBarcode, runUtility, utilityCsv, utilityFields, utilityText } from './engine';
import type { UtilityResult, UtilityTable } from './result';
import {
    everydaySpec,
    isBarcode,
    isLiveClock,
    isRandomUtility,
    type EverydaySlug,
    type EverydayTask,
    type UtilitySetting,
    type UtilityValues,
} from './specs';

function Control({
    field,
    value,
    set,
}: {
    field: UtilitySetting;
    value: string | number;
    set: (value: string | number) => void;
}) {
    if (field.kind === 'number' || field.kind === 'choice')
        return <Setting field={field} value={value} set={set} />;
    if (field.kind === 'text')
        return <Setting field={{ ...field, kind: 'text' }} value={value} set={set} />;
    return (
        <label className="flex min-w-0 flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
            {field.label}
            {field.kind === 'multiline' ? (
                <textarea
                    value={value}
                    maxLength={field.max}
                    onChange={(event) => set(event.target.value)}
                    rows={2}
                    className="min-h-12 w-64 max-w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-xs dark:border-white/10 dark:bg-zinc-950"
                />
            ) : (
                <Input
                    type={field.kind}
                    value={value}
                    onChange={(event) => set(event.target.value)}
                    className="h-8 w-44 max-w-full text-xs"
                />
            )}
        </label>
    );
}

function Table({ table }: { table: UtilityTable }) {
    return (
        <div
            className="overflow-x-auto border-t border-slate-200 dark:border-white/10"
            tabIndex={0}
            role="region"
            aria-label="Result details"
        >
            <table className="w-full text-start text-sm whitespace-nowrap">
                <thead className="bg-slate-50 dark:bg-white/5">
                    <tr>
                        {table.columns.map((label) => (
                            <th
                                className="px-4 py-2 text-start font-medium"
                                scope="col"
                                key={label}
                            >
                                {label}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/10">
                    {table.rows.map((row, index) => (
                        <tr key={index}>
                            {row.map((value, column) => (
                                <td className="px-4 py-2 font-mono text-xs" key={column}>
                                    {table.columns[column] === 'HEX' && (
                                        <span
                                            aria-hidden="true"
                                            className="mr-2 inline-block size-3 rounded border border-slate-300 align-middle"
                                            style={{ backgroundColor: String(value) }}
                                        />
                                    )}
                                    {value}
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

const extraFields: Partial<Record<EverydaySlug, string[]>> = { scientific: ['answer', 'memory'] };
const keypad = [
    ['7', '8', '9', '/'],
    ['4', '5', '6', '*'],
    ['1', '2', '3', '-'],
    ['0', '.', 'ans', '+'],
].flat();
const functions = ['(', ')', '^', '!', 'sin(', 'cos(', 'tan(', 'sqrt(', 'ln(', 'log(', 'pi', 'e'];
const keyLabels: Record<string, string> = {
    '/': 'Divide',
    '*': 'Multiply',
    '-': 'Subtract',
    '+': 'Add',
    '(': 'Open parenthesis',
    ')': 'Close parenthesis',
    '^': 'Raise to a power',
    '!': 'Factorial',
    '.': 'Decimal point',
    'sin(': 'Sine',
    'cos(': 'Cosine',
    'tan(': 'Tangent',
    'sqrt(': 'Square root',
    'ln(': 'Natural logarithm',
    'log(': 'Base-ten logarithm',
    ans: 'Last answer',
};

function Calculator({
    task,
    slug,
    title,
    operation,
}: {
    task: EverydayTask;
    slug: EverydaySlug;
    title: string;
    operation: Operation;
}) {
    const [values, setValues] = useState<UtilityValues>((): UtilityValues => {
        const now = new Date().toISOString();
        if (slug === 'relative-time')
            return { date: now.slice(0, 16), reference: now.slice(0, 16) };
        if (slug === 'age') return { asOf: now.slice(0, 10) };
        if (slug === 'week-number') return { date: now.slice(0, 10) };
        return {};
    });
    const [submitted, setSubmitted] = useState<UtilityValues>();
    const [history, setHistory] = useState<{ expression: string; value: string }[]>([]);
    const random = isRandomUtility(slug);
    const scientific = slug === 'scientific';
    const fields = utilityFields(slug, values).filter(
        (field) => !extraFields[slug]?.includes(field.key),
    );
    const expression = scientific ? String(values.expression ?? fields[0].initial) : '';
    const [clear, setClear] = useState(false);
    const pending = random || scientific;
    const inputs = pending ? submitted : values;
    const outcome = useMemo(() => {
        if (clear || !inputs) return {};
        try {
            return { output: runUtility(slug, inputs) };
        } catch (error) {
            return { error: (error as Error).message };
        }
    }, [clear, inputs, slug]);
    const output = outcome.output;
    const text = output ? utilityText(output) : '';
    const csv = output ? utilityCsv(output) : '';
    useReport(operation, output, slug);
    function update(key: string, value: string | number) {
        setClear(false);
        if (random || (scientific && key !== 'memory')) setSubmitted(undefined);
        if (key === 'category')
            setValues((current) => ({ value: current.value ?? 1, category: value }));
        else if (key === 'units' && (slug === 'bmi' || slug === 'tdee'))
            setValues((current) => {
                const us = String(value).startsWith('US');
                const height = Number(current.height ?? 175) * (us ? 1 / 2.54 : 2.54);
                const weight = Number(current.weight ?? 70) * (us ? 1 / 0.45359237 : 0.45359237);
                return {
                    ...current,
                    units: value,
                    height: Number(height.toFixed(3)),
                    weight: Number(weight.toFixed(3)),
                };
            });
        else setValues((current) => ({ ...current, [key]: value }));
    }
    function run() {
        if (scientific && !expression.trim()) return;
        setClear(false);
        setSubmitted({ ...values });
        if (scientific) {
            try {
                const value = runUtility(slug, values).rows[0].value;
                setHistory((previous) => [{ expression, value }, ...previous].slice(0, 8));
                setValues((previous) => ({ ...previous, answer: Number(value) }));
            } catch {
                /* The result panel displays the error. */
            }
        }
    }
    return (
        <Panel
            title={title}
            fill
            guide="utility-result"
            settings={
                <div
                    data-guide="utility-settings"
                    className="flex min-w-0 flex-wrap items-center gap-3"
                    onKeyDown={(event) => {
                        if (
                            scientific &&
                            event.key === 'Enter' &&
                            event.target instanceof HTMLInputElement
                        )
                            run();
                    }}
                >
                    {fields.map((field) => (
                        <Control
                            key={field.key}
                            field={field}
                            value={values[field.key] ?? field.initial}
                            set={(value) => update(field.key, value)}
                        />
                    ))}
                </div>
            }
            actions={
                <>
                    {pending && (
                        <Button
                            size="sm"
                            variant="primary"
                            className="btn-accent"
                            disabled={scientific && !expression.trim()}
                            onClick={run}
                        >
                            {random ? 'Generate' : 'Calculate'}
                        </Button>
                    )}
                    {output && (
                        <>
                            <CopyChip text={csv ? text + '\n\n' + csv : text} what="all results" />
                            <SplitDownload
                                formats={[
                                    downloadFile(
                                        new File([text], slug + '.txt', { type: 'text/plain' }),
                                    ),
                                    ...(csv
                                        ? [
                                              downloadFile(
                                                  new File([csv], slug + '.csv', {
                                                      type: 'text/csv',
                                                  }),
                                              ),
                                          ]
                                        : []),
                                ]}
                            />
                        </>
                    )}
                </>
            }
        >
            {scientific && (
                <div className="flex flex-wrap items-start gap-3 border-b border-slate-200 px-4 py-3 dark:border-white/10">
                    {[
                        { label: 'Numbers and operators', values: keypad },
                        { label: 'Scientific functions', values: functions },
                    ].map(({ label, values: group }) => (
                        <div
                            key={label}
                            role="group"
                            aria-label={label}
                            className="grid min-w-0 grid-cols-4 gap-1.5"
                        >
                            {group.map((key) => (
                                <Button
                                    key={key}
                                    variant="outline"
                                    size="sm"
                                    className="min-w-10 px-1.5 font-mono"
                                    aria-label={keyLabels[key]}
                                    onClick={() =>
                                        update(
                                            'expression',
                                            String(values.expression ?? fields[0].initial) + key,
                                        )
                                    }
                                >
                                    {key}
                                </Button>
                            ))}
                        </div>
                    ))}
                    <div
                        role="group"
                        aria-label="Expression and memory"
                        className="flex flex-wrap gap-2"
                    >
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                                update('expression', '');
                                setClear(true);
                            }}
                        >
                            Clear
                        </Button>
                        <Button
                            variant="outline"
                            size="sm"
                            disabled={!output}
                            onClick={() => update('memory', Number(output?.rows[0].value))}
                        >
                            Store
                        </Button>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() =>
                                update('expression', String(values.expression ?? '') + 'mem')
                            }
                        >
                            Recall
                        </Button>
                    </div>
                </div>
            )}
            {outcome.error ? (
                <ToolError message={outcome.error} />
            ) : output ? (
                <Motion motionKey={text + csv}>
                    <ValueRows rows={output.rows} narrow />
                    {output.table && <Table table={output.table} />}
                </Motion>
            ) : (
                <Empty task={task} title="The result will appear here">
                    {random
                        ? 'Set your options and select Generate.'
                        : 'Enter an expression and select Calculate.'}
                </Empty>
            )}
            {history.length > 0 && (
                <details className="border-t border-slate-200 px-4 py-3 text-sm dark:border-white/10">
                    <summary className="cursor-pointer font-medium">Calculation history</summary>
                    <ul className="mt-2 space-y-2">
                        {history.map(({ expression, value }, index) => (
                            <li key={index}>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="max-w-full font-mono"
                                    onClick={() => update('expression', expression)}
                                >
                                    <span className="truncate">
                                        {expression} = {value}
                                    </span>
                                </Button>
                            </li>
                        ))}
                    </ul>
                </details>
            )}
        </Panel>
    );
}

function useReport(operation: Operation, output: UtilityResult | undefined, slug: EverydaySlug) {
    const { publish } = operation;
    useEffect(() => {
        if (!output) {
            publish(undefined);
            return;
        }
        const csv = utilityCsv(output);
        const summary = utilityText(output);
        const text = csv ? summary + '\n\n' + csv : summary;
        publish({
            cards: output.rows.map(({ label, value }) => ({ label, text: value })),
            text,
            shareText: text,
            file: slug + '.txt',
        });
    }, [output, publish, slug]);
}

function Barcode({
    task,
    slug,
    title,
    operation,
}: {
    task: EverydayTask;
    slug: EverydaySlug;
    title: string;
    operation: Operation;
}) {
    const [values, setValues] = useState<UtilityValues>({});
    const [reply, setReply] = useState<{
        request: UtilityValues;
        barcode?: Awaited<ReturnType<typeof runBarcode>>;
        error?: string;
    }>();
    const [png, setPng] = useState<{ file: File; source: string }>();
    const fields = utilityFields(slug, values);
    const active = reply?.request === values ? reply : undefined;
    const barcode = active?.barcode;
    const svg = useMemo(
        () => barcode && new File([barcode.svg], slug + '.svg', { type: 'image/svg+xml' }),
        [barcode, slug],
    );
    const url = useImageUrl(svg);
    useEffect(() => {
        let cancelled = false;
        void runBarcode(slug, values).then(
            (barcode) => {
                if (!cancelled) setReply({ request: values, barcode });
            },
            (error) => {
                if (!cancelled) setReply({ request: values, error: (error as Error).message });
            },
        );
        return () => {
            cancelled = true;
        };
    }, [slug, values]);
    useEffect(() => {
        if (!url) return;
        let cancelled = false;
        const image = new Image();
        image.onload = () => {
            const { canvas, context } = canvasAt(image.naturalWidth, image.naturalHeight);
            context.drawImage(image, 0, 0);
            void encodeCanvas(canvas, 'image/png')
                .then((blob) => {
                    if (!cancelled)
                        setPng({
                            file: new File([blob], slug + '.png', { type: 'image/png' }),
                            source: url,
                        });
                })
                .catch(() => undefined);
        };
        image.src = url;
        return () => {
            cancelled = true;
        };
    }, [slug, url]);
    useReport(operation, barcode?.summary, slug);
    return (
        <Panel
            title={title}
            fill
            guide="utility-result"
            settings={
                <div
                    data-guide="utility-settings"
                    className="flex min-w-0 flex-wrap items-center gap-3"
                >
                    {fields.map((field) => (
                        <Control
                            key={field.key}
                            field={field}
                            value={values[field.key] ?? field.initial}
                            set={(value) =>
                                setValues((previous) =>
                                    field.key === 'format'
                                        ? { format: value, labels: previous.labels ?? 'Show' }
                                        : { ...previous, [field.key]: value },
                                )
                            }
                        />
                    ))}
                </div>
            }
            actions={
                svg &&
                barcode && (
                    <>
                        <CopyChip text={barcode.value} what="barcode value" />
                        <SplitDownload
                            formats={[
                                downloadFile(svg),
                                ...(png && png.source === url ? [downloadFile(png.file)] : []),
                            ]}
                        />
                    </>
                )
            }
        >
            {values.value === '' ? (
                <Empty task={task} title="The barcode will appear here">
                    Enter the text or digits to encode.
                </Empty>
            ) : active?.error ? (
                <ToolError message={active.error} />
            ) : barcode && url ? (
                <Motion motionKey={barcode.value + barcode.format}>
                    <div className="grid justify-items-center p-5">
                        <img
                            className="max-w-full rounded-lg border border-slate-200"
                            src={url}
                            alt={barcode.format + ' barcode for ' + barcode.value}
                        />
                    </div>
                    <ValueRows rows={barcode.summary.rows} narrow />
                </Motion>
            ) : (
                <WorkSkeleton
                    kind="image"
                    label="Rendering barcode"
                    image={{ width: 352, height: 96 }}
                />
            )}
        </Panel>
    );
}

export default function EverydayPage({
    task,
    operation,
}: {
    task: EverydayTask;
    operation: Operation;
}) {
    const [, slug, title] = everydaySpec(task);
    return (
        <div className="flex h-full min-h-0 flex-col" data-enter>
            {isLiveClock(slug) ? (
                <ClockPage key={slug} task={task} />
            ) : isBarcode(slug) ? (
                <Barcode key={slug} task={task} slug={slug} title={title} operation={operation} />
            ) : (
                <Calculator
                    key={slug}
                    task={task}
                    slug={slug}
                    title={title}
                    operation={operation}
                />
            )}
        </div>
    );
}

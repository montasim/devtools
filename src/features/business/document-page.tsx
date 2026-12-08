import { useEffect, useMemo, useState } from 'react';
import { Delete02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CopyChip } from '@/features/json/components/result/cards-view';
import type { DownloadFormat } from '@/features/json/download/formats';
import { EVEN_SPLIT } from '@/features/security/components/layout';
import { downloadFile } from '@/features/security/components/local-file-page';
import { ToolError } from '@/features/security/components/security-results';
import {
    Bar,
    BarSelect,
    Empty,
    Motion,
    Panel,
    SplitDownload,
} from '@/features/security/components/security-ui';
import type { Operation } from '@/features/security/components/security-workspace';
import {
    currencies,
    documentText,
    maxRows,
    newDocument,
    newItem,
    summarizeDocument,
    type DocumentInput,
    type Item,
} from './document';
import { documentHtml, documentPdf, supportsBusinessPdf } from './document-format';
import {
    documentKind,
    documentSpec,
    hasItemDate,
    hasPrices,
    hasShipping,
    hasTax,
    type DocumentTask,
} from './specs';

type StringFieldProps = {
    label: string;
    value: string;
    set: (value: string) => void;
    max?: number;
    type?: 'text' | 'date' | 'textarea';
    name?: string;
};
function StringField({ label, value, set, max, type = 'text', name }: StringFieldProps) {
    return (
        <label className="grid min-w-0 content-start gap-1 text-xs text-slate-600 dark:text-slate-300">
            <span>{label}</span>
            {type === 'textarea' ? (
                <textarea
                    aria-label={name}
                    className="min-h-16 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm dark:border-white/10 dark:bg-zinc-900"
                    maxLength={max}
                    value={value}
                    onChange={(event) => set(event.currentTarget.value)}
                />
            ) : (
                <Input
                    aria-label={name}
                    className="h-8 min-w-0 text-sm"
                    type={type}
                    value={value}
                    maxLength={max}
                    onChange={(event) => set(event.currentTarget.value)}
                />
            )}
        </label>
    );
}

function DecimalField({
    label,
    value,
    set,
    name,
}: {
    label: string;
    value: number;
    set: (value: number) => void;
    name?: string;
}) {
    return (
        <label className="grid min-w-0 content-start gap-1 text-xs text-slate-600 dark:text-slate-300">
            <span>{label}</span>
            <Input
                type="number"
                aria-label={name}
                min={0}
                step={0.001}
                inputMode="decimal"
                className="h-8 min-w-0 font-mono text-xs"
                value={Number.isFinite(value) ? value : ''}
                onChange={(event) => set(event.currentTarget.valueAsNumber)}
            />
        </label>
    );
}

const localDate = () => {
    const now = new Date();
    return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
};
const currencyOptions = currencies.map((value) => ({ value, label: value }));
type EditableLine = { id: number; item: Item };

export default function BusinessDocumentPage({
    task,
    operation,
}: {
    task: DocumentTask;
    operation: Operation;
}) {
    const kind = documentKind(task);
    const spec = documentSpec(kind);
    const [form, setForm] = useState<DocumentInput>(() => newDocument(localDate()));
    const [lines, setLines] = useState<EditableLine[]>([{ id: 1, item: newItem() }]);
    const [nextId, setNextId] = useState(2);
    const outcome = useMemo(() => {
        if (
            !form.from.trim() ||
            !form.to.trim() ||
            !form.number.trim() ||
            !lines.some(({ item }) => item.description.trim())
        )
            return {};
        try {
            const summary = summarizeDocument(kind, {
                ...form,
                items: lines.map(({ item }) => item),
            });
            return { summary, text: documentText(summary), html: documentHtml(summary) };
        } catch (cause) {
            return { error: (cause as Error).message };
        }
    }, [form, kind, lines]);
    const { summary, text, html, error } = outcome;
    const { publish } = operation;
    useEffect(() => {
        if (!summary || !text) {
            publish(undefined);
            return;
        }
        publish({
            title: summary.title + ' #' + summary.number,
            cards: [{ label: summary.title, text }],
            shareText: text,
            text,
            file: summary.filename + '.txt',
        });
    }, [publish, summary, text]);
    const set = <K extends keyof DocumentInput>(key: K, value: DocumentInput[K]) =>
        setForm((previous) => ({ ...previous, [key]: value }));
    const patchLine = (id: number, change: Partial<Item>) =>
        setLines((previous) =>
            previous.map((line) =>
                line.id === id ? { id, item: { ...line.item, ...change } } : line,
            ),
        );
    const priceLabel =
        kind === 'timesheet' ? 'Hourly rate' : kind === 'expense' ? 'Amount' : 'Unit price';
    const quantityLabel = kind === 'timesheet' ? 'Hours' : 'Quantity';
    const formats: DownloadFormat[] = [];
    if (summary && text && html) {
        const pdf = downloadFile(
            new File([], summary.filename + '.pdf', { type: 'application/pdf' }),
        );
        formats.push(
            supportsBusinessPdf(summary)
                ? {
                      ...pdf,
                      build: async () => ({
                          data: new Blob([await documentPdf(summary)], { type: 'application/pdf' }),
                          mime: 'application/pdf',
                      }),
                  }
                : { ...pdf, label: 'Print / Save as PDF', print: () => html },
            downloadFile(new File([html], summary.filename + '.html', { type: 'text/html' })),
            downloadFile(new File([text], summary.filename + '.txt', { type: 'text/plain' })),
        );
    }
    return (
        <div className={EVEN_SPLIT} data-enter-group>
            <Panel
                title="Document details"
                fill
                guide="business-details"
                settings={
                    hasPrices(kind) && (
                        <BarSelect
                            label="Currency"
                            options={currencyOptions}
                            value={form.currency ?? 'USD'}
                            onChange={(value) => set('currency', value)}
                        />
                    )
                }
            >
                <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2">
                    <StringField
                        label="Document number"
                        max={48}
                        value={form.number}
                        set={(value) => set('number', value)}
                    />
                    <StringField
                        label={spec.date}
                        type="date"
                        value={form.date}
                        set={(value) => set('date', value)}
                    />
                    <StringField
                        label={spec.from}
                        type="textarea"
                        max={500}
                        value={form.from}
                        set={(value) => set('from', value)}
                    />
                    <StringField
                        label={spec.to}
                        type="textarea"
                        max={500}
                        value={form.to}
                        set={(value) => set('to', value)}
                    />
                    {spec.deadline && (
                        <StringField
                            label={spec.deadline}
                            type="date"
                            value={form.deadline ?? ''}
                            set={(value) => set('deadline', value)}
                        />
                    )}
                    {spec.reference && (
                        <StringField
                            label={spec.reference}
                            max={160}
                            value={form.reference ?? ''}
                            set={(value) => set('reference', value)}
                        />
                    )}
                </div>
                <section
                    data-guide="business-items"
                    className="border-y border-slate-200 dark:border-white/10"
                >
                    <Bar
                        actions={
                            <Button
                                variant="outline"
                                size="sm"
                                disabled={lines.length >= maxRows}
                                onClick={() => {
                                    setLines((previous) => [
                                        ...previous,
                                        { id: nextId, item: newItem() },
                                    ]);
                                    setNextId(nextId + 1);
                                }}
                            >
                                Add item
                            </Button>
                        }
                    >
                        <h3 className="text-sm font-semibold">
                            {kind === 'expense'
                                ? 'Expenses'
                                : kind === 'timesheet'
                                  ? 'Time entries'
                                  : 'Line items'}
                        </h3>
                    </Bar>
                    <ol className="divide-y divide-slate-100 dark:divide-white/10">
                        {lines.map(({ id, item }, index) => (
                            <li key={id} className="p-4">
                                <fieldset className="min-w-0">
                                    <legend className="sr-only">Item {index + 1}</legend>
                                    <div className="mb-2 flex items-end gap-2">
                                        <div className="min-w-0 flex-1">
                                            <StringField
                                                label="Description"
                                                name={'Item ' + (index + 1) + ' description'}
                                                max={240}
                                                value={item.description}
                                                set={(value) =>
                                                    patchLine(id, { description: value })
                                                }
                                            />
                                        </div>
                                        <Button
                                            size="icon-sm"
                                            variant="outline"
                                            aria-label={'Remove item ' + (index + 1)}
                                            // The only line can't go; keep its slot so the row doesn't shift.
                                            className={lines.length === 1 ? 'invisible' : undefined}
                                            disabled={lines.length === 1}
                                            onClick={() =>
                                                setLines((previous) =>
                                                    previous.filter((line) => line.id !== id),
                                                )
                                            }
                                        >
                                            <HugeiconsIcon icon={Delete02Icon} size={15} />
                                        </Button>
                                    </div>
                                    <div className="grid grid-cols-2 gap-2">
                                        {hasItemDate(kind) && (
                                            <StringField
                                                label="Item date"
                                                name={'Item ' + (index + 1) + ' date'}
                                                type="date"
                                                value={item.date ?? ''}
                                                set={(value) => patchLine(id, { date: value })}
                                            />
                                        )}
                                        {kind === 'expense' ? (
                                            <StringField
                                                label="Category"
                                                name={'Item ' + (index + 1) + ' category'}
                                                max={60}
                                                value={item.category ?? ''}
                                                set={(value) => patchLine(id, { category: value })}
                                            />
                                        ) : (
                                            <DecimalField
                                                label={quantityLabel}
                                                name={
                                                    'Item ' +
                                                    (index + 1) +
                                                    ' ' +
                                                    quantityLabel.toLowerCase()
                                                }
                                                value={item.quantity ?? 1}
                                                set={(value) => patchLine(id, { quantity: value })}
                                            />
                                        )}
                                        {hasPrices(kind) && (
                                            <DecimalField
                                                label={priceLabel}
                                                name={
                                                    'Item ' +
                                                    (index + 1) +
                                                    ' ' +
                                                    priceLabel.toLowerCase()
                                                }
                                                value={item.rate ?? 0}
                                                set={(value) => patchLine(id, { rate: value })}
                                            />
                                        )}
                                    </div>
                                </fieldset>
                            </li>
                        ))}
                    </ol>
                </section>
                <div className="grid gap-3 p-4">
                    {hasTax(kind) && (
                        <div className="grid grid-cols-2 gap-3">
                            <DecimalField
                                label="Discount (%)"
                                value={form.discount ?? 0}
                                set={(value) => set('discount', value)}
                            />
                            <DecimalField
                                label="Tax (%)"
                                value={form.tax ?? 0}
                                set={(value) => set('tax', value)}
                            />
                            {hasShipping(kind) && (
                                <DecimalField
                                    label="Shipping"
                                    value={form.shipping ?? 0}
                                    set={(value) => set('shipping', value)}
                                />
                            )}
                        </div>
                    )}
                    <StringField
                        label="Notes"
                        type="textarea"
                        max={1000}
                        value={form.notes ?? ''}
                        set={(value) => set('notes', value)}
                    />
                </div>
            </Panel>
            <Panel
                title="Preview"
                fill
                flush
                guide="business-preview"
                actions={
                    text && (
                        <>
                            <CopyChip text={text} what="document" />
                            <SplitDownload formats={formats} />
                        </>
                    )
                }
            >
                {error ? (
                    <ToolError message={error} />
                ) : html && text ? (
                    <Motion
                        motionKey={text}
                        className="flex min-h-0 flex-1 flex-col bg-slate-50 p-3 sm:p-4 dark:bg-zinc-950"
                    >
                        <iframe
                            title={spec.title + ' preview'}
                            sandbox=""
                            srcDoc={html}
                            className="min-h-80 w-full flex-1 rounded-lg border border-slate-200 bg-white dark:border-white/10"
                        />
                    </Motion>
                ) : (
                    <Empty task={task} title="The document will appear here">
                        Enter a document number, the sender and recipient, and at least one line
                        item.
                    </Empty>
                )}
            </Panel>
        </div>
    );
}

import { AlertCircleIcon, Invoice01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useState } from 'react';

import { BizDocStatus } from '@/components/page-types/biz-doc-status';
import { BizInvoiceForm } from '@/components/page-types/biz-invoice-form';
import { BIZ_DOC_NUMBERS } from '@/components/page-types/biz-doc-tools';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { Badge } from '@/components/ui/badge';
import { Pane, PaneRow, PhoneTabs, StatusNote } from '@/components/ui/code';
import { FormPanel } from '@/components/ui/figures';
import { FormHeading } from '@/components/ui/form-fields';
import {
    DocumentLine,
    DocumentLines,
    DocumentPage,
    DocumentTitle,
    MissingMark,
} from '@/components/ui/pages';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Text } from '@/components/ui/typography';
import { BarSpacer, Canvas, InspectorSettings, StripField } from '@/components/ui/workspace';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import {
    INVOICE_DRAFT,
    invoiceMissing,
    invoiceMoney,
    invoiceTotals,
    type InvoiceDraft,
} from '@/lib/invoice-draft';
import type { HistorySeed } from '@/lib/tool-history';
import { settingsFor } from '@/lib/tool-settings';

const STATES: ToolStates = {
    empty: (
        <PaneRow>
            <Pane width="source">
                <FormPanel pad="note">
                    <FormHeading title="Needed" detail="" size="inherit" />
                    <Text size="inherit" tone="muted">
                        Five things make a document: its number, the date, who it is from, who it is
                        for and one item. The number, date and your details fill in for you.
                    </Text>
                </FormPanel>
            </Pane>
            <Canvas>
                <DocumentPage size="blank">Your document will appear here</DocumentPage>
            </Canvas>
        </PaneRow>
    ),
    work: {
        title: 'Making the PDF',
        steps: [
            { label: 'Lay out the pages', seconds: 1.5 },
            { label: 'Embed the fonts', seconds: 2, total: 1.8, unit: 'MB' },
            { label: 'Write the PDF', seconds: 1 },
        ],
    },
    error: {
        title: 'Bill to is needed',
        detail: 'Add who the invoice is for. Download took you to the field; nothing else is missing.',
        action: 'Go to Bill to',
    },
    warning: {
        title: 'Script not in the PDF font',
        detail: 'The customer name uses Bengali script. The PDF switches to print with system fonts.',
    },
};

const SETTINGS = [
    { label: 'Template', value: 'clean', items: ['Clean', 'Classic', 'Bold'] },
    { label: 'Currency', value: 'usd', items: ['USD', 'EUR', 'GBP'] },
    { label: 'Paper', value: 'a4', items: ['A4', 'Letter'] },
];

const PAPER: Record<string, string> = { a4: 'A4 · 210 × 297 mm', letter: 'Letter · 8.5 × 11 in' };

type Chosen = Record<string, string>;

function paper(size: 'sheet' | 'sheet-sm', draft: InvoiceDraft, chosen: Chosen) {
    const { lines, rate, tax, total } = invoiceTotals(draft);
    const template = chosen.Template;
    const extra = (field: string) => draft.extras[field]?.trim() ?? '';
    const details = [
        extra('Due date') && `Due ${extra('Due date')}`,
        extra('Reference / PO') && `Ref ${extra('Reference / PO')}`,
    ].filter(Boolean);
    return (
        <Canvas align="sheet">
            <DocumentPage size={size}>
                {extra('Logo') ? <DocumentTitle size="md">{extra('Logo')}</DocumentTitle> : null}
                <DocumentLine
                    label={
                        <DocumentTitle size={template === 'classic' ? 'md' : 'lg'}>
                            Invoice
                        </DocumentTitle>
                    }
                    value={[draft.number, draft.date].filter((part) => part.trim()).join(' · ')}
                />
                {details.length ? (
                    <Text size="inherit" tone="inherit">
                        {details.join(' · ')}
                    </Text>
                ) : null}
                <Text size="inherit" tone="inherit">
                    From: {draft.from}
                </Text>
                {draft.to.trim() ? (
                    <Text size="inherit" tone="inherit">
                        Bill to: {draft.to}
                    </Text>
                ) : (
                    <MissingMark>Bill to: needed</MissingMark>
                )}
                <DocumentLines>
                    {lines.map((line) => (
                        <DocumentLine
                            key={line.id}
                            label={line.label}
                            value={invoiceMoney(line.amount)}
                        />
                    ))}
                    {draft.tax ? (
                        <DocumentLine
                            label={`Tax ${rate}%${draft.taxMode === 'inclusive' ? ' included' : ''}`}
                            value={invoiceMoney(tax)}
                        />
                    ) : null}
                    <DocumentLine
                        label="Total"
                        value={`${chosen.Currency?.toUpperCase()} ${invoiceMoney(total)}`}
                        total
                        ink={template === 'bold' ? { size: 16, color: '#534ab7' } : undefined}
                    />
                </DocumentLines>
                {extra('Notes') ? (
                    <Text size="inherit" tone="inherit">
                        Notes: {extra('Notes')}
                    </Text>
                ) : null}
                <Text size="inherit" tone="muted">
                    {PAPER[chosen.Paper ?? 'a4']}
                </Text>
            </DocumentPage>
        </Canvas>
    );
}

const HISTORY: HistorySeed[] = [
    { label: 'New invoice INV-0042', kind: 'open', minutesAgo: 2900 },
    { label: 'Bill to Acme Ltd', kind: 'edit', minutesAgo: 2895 },
    { label: 'Add 3 items', kind: 'edit', minutesAgo: 30 },
    { label: 'Tax 20%', kind: 'setting', minutesAgo: 12 },
    { label: 'Download PDF', kind: 'export', minutesAgo: 4 },
];

export function BizDocumentPage({ title = 'Invoice generator', tasks, state }: PageTypeProps) {
    const identity = useToolIdentity();
    const number = identity ? BIZ_DOC_NUMBERS[identity.id] : undefined;
    const own = identity && number ? settingsFor(identity.id, identity.pageType) : undefined;
    const label = (key: string) => own?.f.find((field) => field.key === key)?.l ?? key;
    const itemsAt = own ? own.f.findIndex((field) => field.key === 'items') : -1;
    const columns = (own?.f ?? [])
        .slice(itemsAt + 1)
        .filter((field) => !field.view)
        .map((field) => field.l);
    const docName = own?.n.replace(/ (Generator|Maker|Builder)$/, '') ?? title;
    const [draft, setDraft] = useState(INVOICE_DRAFT);
    const [chosen, setChosen] = useState<Chosen>(
        Object.fromEntries(SETTINGS.map((setting) => [setting.label, setting.value])),
    );
    const [phoneView, setPhoneView] = useState('edit');
    const missing = invoiceMissing(draft);
    const needed = `${missing.length} thing${missing.length === 1 ? '' : 's'} needed`;
    const totalText = `${chosen.Currency?.toUpperCase()} ${invoiceMoney(invoiceTotals(draft).total)}`;
    const form = <BizInvoiceForm draft={draft} onChange={setDraft} />;
    return (
        <ToolWorkspace
            history={
                own
                    ? [{ label: `New ${docName.toLowerCase()}`, kind: 'open', minutesAgo: 3 }]
                    : HISTORY
            }
            state={state}
            states={
                own
                    ? {
                          ...STATES,
                          error: {
                              title: `${label('to')} is needed`,
                              detail: `Add ${label('to').toLowerCase()}. Download took you to the field.`,
                              action: `Go to ${label('to')}`,
                          },
                          warning: {
                              title: 'Script not in the PDF font',
                              detail: 'A name uses a script the PDF font lacks. The PDF switches to print with system fonts.',
                          },
                      }
                    : STATES
            }
            guide={
                own
                    ? {
                          steps: [
                              `Fill in ${['number', 'date', 'from', 'to'].map(label).join(', ')}`,
                              `Add items, one per line: ${columns.join(' | ')}`,
                              'Add tax, discount, shipping or notes only if you need them',
                              'Download the PDF',
                          ],
                          tip: 'The preview and totals update as you type.',
                      }
                    : undefined
            }
            title={title}
            tasks={tasks ?? [{ label: title }]}
            settingsRight
            inspector={
                !own
                    ? (size) =>
                          size === 'phone' ? undefined : (
                              <InspectorSettings>
                                  <BizInvoiceForm draft={draft} onChange={setDraft} sidebar />
                              </InspectorSettings>
                          )
                    : undefined
            }
            file={{
                name: number ?? 'INV-0042',
                icon: Invoice01Icon,
                onRemove: () => undefined,
            }}
            canUndo
            mainAction={{
                label: 'PDF',
                menuLabel: 'Download options',
                items: [{ label: 'PDF' }, { label: 'Print' }, { label: 'HTML' }],
            }}
            options={
                <>
                    {SETTINGS.map((setting) => (
                        <StripField key={setting.label} label={setting.label}>
                            <Select
                                value={chosen[setting.label]}
                                onValueChange={(value) =>
                                    setChosen({ ...chosen, [setting.label]: value })
                                }
                            >
                                <SelectTrigger aria-label={setting.label}>
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {setting.items.map((item) => (
                                        <SelectItem key={item} value={item.toLowerCase()}>
                                            {item}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </StripField>
                    ))}
                    <BarSpacer />
                    {missing.length ? (
                        <Badge tone="warning">
                            <HugeiconsIcon icon={AlertCircleIcon} />
                            {needed}
                        </Badge>
                    ) : null}
                </>
            }
            main={(size) =>
                size === 'phone' ? (
                    <Pane>
                        <PhoneTabs>
                            <ToggleGroup
                                type="single"
                                width="full"
                                value={phoneView}
                                onValueChange={(view) => view && setPhoneView(view)}
                                aria-label="Show"
                            >
                                <ToggleGroupItem value="edit">
                                    {missing.length ? `Edit · ${missing.length} needed` : 'Edit'}
                                </ToggleGroupItem>
                                <ToggleGroupItem value="preview">Preview</ToggleGroupItem>
                            </ToggleGroup>
                        </PhoneTabs>
                        {phoneView === 'preview' ? paper('sheet-sm', draft, chosen) : form}
                    </Pane>
                ) : (
                    <PaneRow>
                        {own ? (
                            <Pane width={size === 'tablet' ? 'narrow' : 'source'}>{form}</Pane>
                        ) : null}
                        {paper(size === 'tablet' ? 'sheet-sm' : 'sheet', draft, chosen)}
                    </PaneRow>
                )
            }
            status={
                number ? (
                    <BizDocStatus fallbackName={number} />
                ) : (
                    <>
                        <StatusNote tone={missing.length ? 'warning' : undefined}>
                            {missing.length
                                ? `${needed} before the PDF: ${missing.join(', ')}`
                                : `Ready: ${draft.number.replace(/[^\w.-]+/g, '-')}.pdf`}
                        </StatusNote>
                        <BarSpacer />
                        <StatusNote>Draft kept in this browser · Total {totalText}</StatusNote>
                    </>
                )
            }
        />
    );
}

import { ConfirmButton } from '@/components/ui/confirm-button';
import {
    Add01Icon,
    AlertCircleIcon,
    Cancel01Icon,
    Invoice01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { BizDocStatus } from '@/components/page-types/biz-doc-status';
import { BIZ_DOC_NUMBERS } from '@/components/page-types/biz-doc-tools';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Pane, PaneRow, PhoneTabs, StatusNote } from '@/components/ui/code';
import { ChipRow } from '@/components/ui/design';
import { FormPanel } from '@/components/ui/figures';
import {
    ColumnLabel,
    FieldGrid,
    FormField,
    FormGroup,
    FormHeading,
} from '@/components/ui/form-fields';
import { Input } from '@/components/ui/input';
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
import { BarSpacer, Canvas, StripField } from '@/components/ui/workspace';
import { useToolIdentity } from '@/hooks/use-tool-identity';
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

const ITEMS = [
    ['Design work', '1', '1,200.00'],
    ['Hosting', '12', '15.00'],
];

const OPTIONAL = ['Due date', 'Reference / PO', 'Discount', 'Shipping', 'Notes', 'Logo'];

const FORM = (
    <FormPanel pad="document">
        <FormHeading title="Needed" detail="4 of 5 done" progress={80} />
        <FieldGrid>
            <FormField label="Invoice number" hint="next after 0041">
                <Input defaultValue="INV-0042" aria-label="Invoice number" />
            </FormField>
            <FormField label="Date" hint="today">
                <Input defaultValue="12 Dec 2026" aria-label="Date" />
            </FormField>
        </FieldGrid>
        <FormField label="From" hint="remembered">
            <Input defaultValue="Your business · 12 High St" aria-label="From" />
        </FormField>
        <FormField label="Bill to" missing="Needed: who the invoice is for">
            <Input tone="missing" aria-label="Bill to" aria-invalid />
        </FormField>
        <FormField label="Items">
            <FieldGrid columns="items">
                <ColumnLabel>Description</ColumnLabel>
                <ColumnLabel>Qty</ColumnLabel>
                <ColumnLabel>Price</ColumnLabel>
                {ITEMS.map(([description, quantity, price]) => [
                    <Input
                        key={`${description}-d`}
                        defaultValue={description}
                        aria-label="Description"
                    />,
                    <Input
                        key={`${description}-q`}
                        defaultValue={quantity}
                        aria-label="Quantity"
                    />,
                    <Input key={`${description}-p`} defaultValue={price} aria-label="Price" />,
                ])}
            </FieldGrid>
            <ChipRow align="start">
                <Button size="sm">
                    <HugeiconsIcon icon={Add01Icon} />
                    Add item
                </Button>
            </ChipRow>
        </FormField>
        <FormGroup>
            <FormHeading title="Optional" detail="add only what you need" />
            <FormField label="Tax">
                <ChipRow align="start">
                    <Input width="fit" defaultValue="15%" aria-label="Tax rate" />
                    <Select defaultValue="exclusive">
                        <SelectTrigger aria-label="Tax type">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="exclusive">Exclusive</SelectItem>
                            <SelectItem value="inclusive">Inclusive</SelectItem>
                        </SelectContent>
                    </Select>
                    <ConfirmButton
                        confirmation={{ title: 'Remove tax from this document?', action: 'Remove' }}
                        variant="outline-danger"
                        size="icon-sm"
                        aria-label="Remove tax"
                    >
                        <HugeiconsIcon icon={Cancel01Icon} />
                    </ConfirmButton>
                </ChipRow>
            </FormField>
            <ChipRow align="start">
                {OPTIONAL.map((field) => (
                    <Button key={field} variant="dashed" size="field">
                        <HugeiconsIcon icon={Add01Icon} />
                        {field}
                    </Button>
                ))}
            </ChipRow>
        </FormGroup>
    </FormPanel>
);

function paper(size: 'sheet' | 'sheet-sm') {
    return (
        <Canvas align="sheet">
            <DocumentPage size={size}>
                <DocumentLine
                    label={<DocumentTitle size="lg">Invoice</DocumentTitle>}
                    value="INV-0042 · 12 Dec 2026"
                />
                <Text size="inherit" tone="inherit">
                    From: Your business
                </Text>
                <MissingMark>Bill to: needed</MissingMark>
                <DocumentLines>
                    <DocumentLine label="Design work" value="1,200.00" />
                    <DocumentLine label="Hosting × 12" value="180.00" />
                    <DocumentLine label="Tax 15%" value="207.00" />
                    <DocumentLine label="Total" value="USD 1,587.00" total />
                </DocumentLines>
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
                            <Select defaultValue={setting.value}>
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
                    <Badge tone="warning">
                        <HugeiconsIcon icon={AlertCircleIcon} />1 thing needed
                    </Badge>
                </>
            }
            main={(size) =>
                size === 'phone' ? (
                    <Pane>
                        <PhoneTabs>
                            <ToggleGroup
                                type="single"
                                width="full"
                                defaultValue="edit"
                                aria-label="Show"
                            >
                                <ToggleGroupItem value="edit">Edit · 1 needed</ToggleGroupItem>
                                <ToggleGroupItem value="preview">Preview</ToggleGroupItem>
                            </ToggleGroup>
                        </PhoneTabs>
                        {FORM}
                    </Pane>
                ) : (
                    <PaneRow>
                        <Pane width={size === 'tablet' ? 'narrow' : 'source'}>{FORM}</Pane>
                        {paper(size === 'tablet' ? 'sheet-sm' : 'sheet')}
                    </PaneRow>
                )
            }
            status={
                number ? (
                    <BizDocStatus fallbackName={number} />
                ) : (
                    <>
                        <StatusNote tone="warning">
                            1 thing needed before the PDF: Bill to
                        </StatusNote>
                        <BarSpacer />
                        <StatusNote>Draft kept in this browser · Total USD 1,587.00</StatusNote>
                    </>
                )
            }
        />
    );
}

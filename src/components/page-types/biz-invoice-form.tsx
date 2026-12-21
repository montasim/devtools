import { Add01Icon, Cancel01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { Button } from '@/components/ui/button';
import { ConfirmButton } from '@/components/ui/confirm-button';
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
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { invoiceMissing, type InvoiceDraft, type InvoiceItem } from '@/lib/invoice-draft';

const OPTIONAL = ['Due date', 'Reference / PO', 'Discount', 'Shipping', 'Notes', 'Logo'];

type Typed = { target: { value: string } };

export function BizInvoiceForm({
    draft,
    onChange,
    sidebar = false,
}: {
    draft: InvoiceDraft;
    onChange: (draft: InvoiceDraft) => void;
    sidebar?: boolean;
}) {
    const { items, tax, extras } = draft;
    const added = Object.keys(extras);
    const setExtra = (field: string, value: string) =>
        onChange({ ...draft, extras: { ...extras, [field]: value } });
    const setTax = (on: boolean) => onChange({ ...draft, tax: on });
    const edit = (key: 'number' | 'date' | 'from' | 'to' | 'taxRate') => ({
        value: draft[key],
        onChange: (event: Typed) => onChange({ ...draft, [key]: event.target.value }),
    });
    const editItem = (item: InvoiceItem, key: 'description' | 'quantity' | 'price') => ({
        value: item[key],
        onChange: (event: Typed) =>
            onChange({
                ...draft,
                items: items.map((old) =>
                    old.id === item.id ? { ...old, [key]: event.target.value } : old,
                ),
            }),
    });
    const billed = Boolean(draft.to.trim());
    const done = 5 - invoiceMissing(draft).length;
    const chips = [...(tax ? [] : ['Tax']), ...OPTIONAL.filter((field) => !added.includes(field))];
    return (
        <FormPanel pad={sidebar ? 'sidebar' : 'document'}>
            <FormHeading title="Needed" detail={`${done} of 5 done`} progress={done * 20} />
            <FieldGrid columns={sidebar ? 'single' : undefined}>
                <FormField label="Invoice number" hint="next after 0041">
                    <Input {...edit('number')} aria-label="Invoice number" />
                </FormField>
                <FormField label="Date" hint="today">
                    <Input {...edit('date')} aria-label="Date" />
                </FormField>
            </FieldGrid>
            <FormField label="From" hint="remembered">
                <Input {...edit('from')} aria-label="From" />
            </FormField>
            <FormField
                label="Bill to"
                missing={billed ? undefined : 'Needed: who the invoice is for'}
            >
                <Input
                    {...edit('to')}
                    tone={billed ? undefined : 'missing'}
                    aria-label="Bill to"
                    aria-invalid={!billed}
                />
            </FormField>
            <FormField label="Items">
                <FieldGrid columns="items">
                    <ColumnLabel>Description</ColumnLabel>
                    <ColumnLabel>Qty</ColumnLabel>
                    <ColumnLabel>Price</ColumnLabel>
                    {items.map((item) => [
                        <Input
                            key={`${item.id}-d`}
                            {...editItem(item, 'description')}
                            placeholder="What it is"
                            aria-label="Description"
                        />,
                        <Input
                            key={`${item.id}-q`}
                            {...editItem(item, 'quantity')}
                            aria-label="Quantity"
                        />,
                        <Input
                            key={`${item.id}-p`}
                            {...editItem(item, 'price')}
                            placeholder="0.00"
                            aria-label="Price"
                        />,
                    ])}
                </FieldGrid>
                <ChipRow align="start">
                    <Button
                        size="sm"
                        onClick={() =>
                            onChange({
                                ...draft,
                                items: [
                                    ...items,
                                    { id: items.length, description: '', quantity: '1', price: '' },
                                ],
                            })
                        }
                    >
                        <HugeiconsIcon icon={Add01Icon} />
                        Add item
                    </Button>
                </ChipRow>
            </FormField>
            <FormGroup>
                <FormHeading title="Optional" detail="add only what you need" />
                {tax ? (
                    <FormField label="Tax">
                        <ChipRow align="start">
                            <Input width="fit" {...edit('taxRate')} aria-label="Tax rate" />
                            <Select
                                value={draft.taxMode}
                                onValueChange={(taxMode) => onChange({ ...draft, taxMode })}
                            >
                                <SelectTrigger aria-label="Tax type">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="exclusive">Exclusive</SelectItem>
                                    <SelectItem value="inclusive">Inclusive</SelectItem>
                                </SelectContent>
                            </Select>
                            <ConfirmButton
                                confirmation={{
                                    title: 'Remove tax from this document?',
                                    action: 'Remove',
                                }}
                                variant="outline-danger"
                                size="icon-sm"
                                aria-label="Remove tax"
                                onClick={() => setTax(false)}
                            >
                                <HugeiconsIcon icon={Cancel01Icon} />
                            </ConfirmButton>
                        </ChipRow>
                    </FormField>
                ) : null}
                {added.map((field) => (
                    <FormField key={field} label={field}>
                        <Input
                            aria-label={field}
                            placeholder={field}
                            value={extras[field] ?? ''}
                            onChange={(event) => setExtra(field, event.target.value)}
                        />
                    </FormField>
                ))}
                {chips.length > 0 ? (
                    <ChipRow align="start">
                        {chips.map((field) => (
                            <Button
                                key={field}
                                variant="dashed"
                                size="field"
                                onClick={() =>
                                    field === 'Tax' ? setTax(true) : setExtra(field, '')
                                }
                            >
                                <HugeiconsIcon icon={Add01Icon} />
                                {field}
                            </Button>
                        ))}
                    </ChipRow>
                ) : null}
            </FormGroup>
        </FormPanel>
    );
}

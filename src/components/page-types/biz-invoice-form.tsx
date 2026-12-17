import { Add01Icon, Cancel01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useState } from 'react';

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

const ITEMS = [
    ['Design work', '1', '1,200.00'],
    ['Hosting', '12', '15.00'],
];

const OPTIONAL = ['Due date', 'Reference / PO', 'Discount', 'Shipping', 'Notes', 'Logo'];

export function BizInvoiceForm() {
    const [items, setItems] = useState(ITEMS.map((item, index) => ({ id: index, item })));
    const [added, setAdded] = useState<string[]>([]);
    const [tax, setTax] = useState(true);
    const chips = [...(tax ? [] : ['Tax']), ...OPTIONAL.filter((field) => !added.includes(field))];
    return (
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
                    {items.map(({ id, item: [description, quantity, price] }) => [
                        <Input
                            key={`${id}-d`}
                            defaultValue={description}
                            placeholder="What it is"
                            aria-label="Description"
                        />,
                        <Input key={`${id}-q`} defaultValue={quantity} aria-label="Quantity" />,
                        <Input
                            key={`${id}-p`}
                            defaultValue={price}
                            placeholder="0.00"
                            aria-label="Price"
                        />,
                    ])}
                </FieldGrid>
                <ChipRow align="start">
                    <Button
                        size="sm"
                        onClick={() =>
                            setItems([...items, { id: items.length, item: ['', '1', ''] }])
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
                        <Input aria-label={field} placeholder={field} />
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
                                    field === 'Tax' ? setTax(true) : setAdded([...added, field])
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

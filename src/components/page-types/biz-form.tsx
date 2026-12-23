import { Add01Icon, Cancel01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { Fragment } from 'react';

import { Button } from '@/components/ui/button';
import { ChipRow } from '@/components/ui/design';
import {
    FieldGrid,
    FormField,
    FormGroup,
    FormHeading,
    ItemCard,
    ItemHead,
} from '@/components/ui/form-fields';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import {
    bizColumns,
    bizOptional,
    ITEM_EXTRAS,
    type BizDraft,
    type BizField,
    type BizPaper,
} from '@/lib/biz-paper';

const PLACEHOLDERS: Record<string, string> = {
    description: 'What it is',
    quantity: '1',
    hours: '1',
    discount: '10%',
    'item-discount': '10%',
    'item-tax': '15%',
    tax: '15%',
};

export function BizForm({
    id,
    fields,
    draft,
    paper,
    inline,
    onChange,
}: {
    id: string;
    fields: BizField[];
    draft: BizDraft;
    paper: BizPaper;
    inline: boolean;
    onChange: (draft: BizDraft) => void;
}) {
    const { values, items } = draft;
    const optional = bizOptional(id, fields);
    const added = optional.filter((key) => key in values);
    const columns = bizColumns(fields);
    const extras = fields.filter((field) => ITEM_EXTRAS.includes(field.key));
    const needs = id === 'credit-note' ? 6 : 5;
    const done = needs - paper.missing.length;
    const label = (key: string) => fields.find((field) => field.key === key)?.l ?? key;
    const isMissing = (key: string) => paper.missing.some((one) => one.key === key);
    const set = (key: string, value: string) =>
        onChange({ ...draft, values: { ...values, [key]: value } });
    const drop = (key: string) =>
        onChange({
            ...draft,
            values: Object.fromEntries(Object.entries(values).filter(([name]) => name !== key)),
        });
    const box = (key: string) => ({
        id: `biz-${key}`,
        'aria-label': label(key),
        value: values[key] ?? '',
        placeholder: PLACEHOLDERS[key],
        onChange: (event: { target: { value: string } }) => set(key, event.target.value),
    });
    const tone = (key: string) => (isMissing(key) ? 'missing' : undefined);
    return (
        <>
            <FormHeading
                title="Needed"
                detail={`${done} of ${needs} done`}
                progress={(done / needs) * 100}
            />
            <FieldGrid columns={inline ? 'single' : 'pair'}>
                <FormField label={label('number')} inline={inline}>
                    <Input {...box('number')} tone={tone('number')} />
                </FormField>
                <FormField label={label('date')} inline={inline}>
                    <Input {...box('date')} type="date" tone={tone('date')} />
                </FormField>
            </FieldGrid>
            {['from', 'to'].map((key) => (
                <FormField key={key} label={label(key)}>
                    <Textarea {...box(key)} rows={2} placeholder="Name, address, contact" />
                </FormField>
            ))}
            {id === 'credit-note' ? (
                <FormField label={label('reference')} inline={inline}>
                    <Input {...box('reference')} tone={tone('reference')} />
                </FormField>
            ) : null}
            <FormField label="Items">
                {items.map((item, index) => (
                    <ItemCard key={item.id}>
                        <ItemHead>
                            Item {index + 1}
                            {items.length > 1 ? (
                                <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    aria-label={`Remove item ${index + 1}`}
                                    onClick={() =>
                                        onChange({
                                            ...draft,
                                            items: items.filter((one) => one.id !== item.id),
                                        })
                                    }
                                >
                                    <HugeiconsIcon icon={Cancel01Icon} />
                                </Button>
                            ) : null}
                        </ItemHead>
                        {[...columns, ...extras.filter(({ key }) => key in item.cells)].map(
                            (column) => (
                                <FormField
                                    key={column.key}
                                    label={column.l}
                                    inline={inline && column.key !== 'description'}
                                >
                                    <Input
                                        id={
                                            index === 0 && column.key === 'description'
                                                ? 'biz-items'
                                                : undefined
                                        }
                                        aria-label={`${column.l}, item ${index + 1}`}
                                        type={column.key === 'item-date' ? 'date' : undefined}
                                        inputMode={
                                            /quantity|hours|price|rate|amount|discount|tax/.test(
                                                column.key,
                                            )
                                                ? 'decimal'
                                                : undefined
                                        }
                                        placeholder={PLACEHOLDERS[column.key]}
                                        value={item.cells[column.key] ?? ''}
                                        onChange={(event) =>
                                            onChange({
                                                ...draft,
                                                items: items.map((one) =>
                                                    one.id === item.id
                                                        ? {
                                                              ...one,
                                                              cells: {
                                                                  ...one.cells,
                                                                  [column.key]: event.target.value,
                                                              },
                                                          }
                                                        : one,
                                                ),
                                            })
                                        }
                                    />
                                </FormField>
                            ),
                        )}
                        {extras.some(({ key }) => !(key in item.cells)) ? (
                            <ChipRow align="start">
                                {extras
                                    .filter(({ key }) => !(key in item.cells))
                                    .map(({ key, l }) => (
                                        <Button
                                            key={key}
                                            variant="dashed"
                                            size="field"
                                            aria-label={`Add ${l.toLowerCase()} to item ${index + 1}`}
                                            onClick={() =>
                                                onChange({
                                                    ...draft,
                                                    items: items.map((one) =>
                                                        one.id === item.id
                                                            ? {
                                                                  ...one,
                                                                  cells: {
                                                                      ...one.cells,
                                                                      [key]: '',
                                                                  },
                                                              }
                                                            : one,
                                                    ),
                                                })
                                            }
                                        >
                                            <HugeiconsIcon icon={Add01Icon} />
                                            {l}
                                        </Button>
                                    ))}
                            </ChipRow>
                        ) : null}
                    </ItemCard>
                ))}
                <ChipRow align="start">
                    <Button
                        size="sm"
                        disabled={items.length >= 100}
                        onClick={() =>
                            onChange({
                                ...draft,
                                items: [
                                    ...items,
                                    {
                                        id: Math.max(...items.map((item) => item.id)) + 1,
                                        cells: {},
                                    },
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
                {added.map((key) => (
                    <Fragment key={key}>
                        <FormField label={label(key)} inline={inline && key !== 'notes'}>
                            {key === 'notes' ? (
                                <Textarea {...box(key)} rows={3} />
                            ) : (
                                <Input
                                    {...box(key)}
                                    type={key === 'deadline' ? 'date' : undefined}
                                />
                            )}
                        </FormField>
                        <ChipRow align="start">
                            {key === 'tax' ? (
                                <Select
                                    value={draft.taxMode}
                                    onValueChange={(taxMode) =>
                                        onChange({
                                            ...draft,
                                            taxMode: taxMode as BizDraft['taxMode'],
                                        })
                                    }
                                >
                                    <SelectTrigger aria-label="Tax type">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="exclusive">Added on top</SelectItem>
                                        <SelectItem value="inclusive">
                                            Included in the prices
                                        </SelectItem>
                                    </SelectContent>
                                </Select>
                            ) : null}
                            <Button variant="ghost" size="sm" onClick={() => drop(key)}>
                                <HugeiconsIcon icon={Cancel01Icon} />
                                Remove {label(key).toLowerCase()}
                            </Button>
                        </ChipRow>
                    </Fragment>
                ))}
                <ChipRow align="start">
                    {optional
                        .filter((key) => !added.includes(key))
                        .map((key) => (
                            <Button
                                key={key}
                                variant="dashed"
                                size="field"
                                onClick={() => set(key, '')}
                            >
                                <HugeiconsIcon icon={Add01Icon} />
                                {label(key)}
                            </Button>
                        ))}
                </ChipRow>
            </FormGroup>
        </>
    );
}

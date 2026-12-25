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
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { ValidInput } from '@/components/ui/valid-input';
import {
    bizColumns,
    bizOptional,
    bizRule,
    ITEM_EXTRAS,
    type BizDraft,
    type BizField,
    type BizPaper,
} from '@/lib/biz-paper';
import { t } from '@/lib/language';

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
    const area = (key: string) => ({
        id: `biz-${key}`,
        'aria-label': label(key),
        'aria-required': isMissing(key) || undefined,
        value: values[key] ?? '',
        onChange: (event: { target: { value: string } }) => set(key, event.target.value),
    });
    const box = (key: string) => ({
        id: `biz-${key}`,
        field: bizRule({ key, l: label(key) }),
        value: values[key] ?? '',
        needed: isMissing(key),
        onSave: (next: string | number) => set(key, String(next)),
    });
    return (
        <>
            <FormHeading
                title="Needed"
                detail={t('{{a}} of {{b}} done', { a: done, b: needs })}
                progress={(done / needs) * 100}
            />
            <FieldGrid columns={inline ? 'single' : 'pair'}>
                <FormField label={label('number')} inline={inline}>
                    <ValidInput {...box('number')} />
                </FormField>
                <FormField label={label('date')} inline={inline}>
                    <ValidInput {...box('date')} type="date" />
                </FormField>
            </FieldGrid>
            {['from', 'to'].map((key) => (
                <FormField key={key} label={label(key)}>
                    <Textarea {...area(key)} rows={2} placeholder={t('Name, address, contact')} />
                </FormField>
            ))}
            {id === 'credit-note' ? (
                <FormField label={label('reference')} inline={inline}>
                    <ValidInput {...box('reference')} />
                </FormField>
            ) : null}
            <FormField label="Items">
                {items.map((item, index) => (
                    <ItemCard key={item.id}>
                        <ItemHead>
                            {t('Item {{a}}', { a: index + 1 })}
                            {items.length > 1 ? (
                                <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    aria-label={t('Remove item {{a}}', { a: index + 1 })}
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
                                    <ValidInput
                                        field={bizRule(column)}
                                        id={
                                            index === 0 && column.key === 'description'
                                                ? 'biz-items'
                                                : undefined
                                        }
                                        aria-label={t('{{a}}, item {{b}}', {
                                            a: column.l,
                                            b: index + 1,
                                        })}
                                        type={column.key === 'item-date' ? 'date' : undefined}
                                        inputMode={
                                            /quantity|hours|price|rate|amount|discount|tax/.test(
                                                column.key,
                                            )
                                                ? 'decimal'
                                                : undefined
                                        }
                                        value={item.cells[column.key] ?? ''}
                                        onSave={(next) =>
                                            onChange({
                                                ...draft,
                                                items: items.map((one) =>
                                                    one.id === item.id
                                                        ? {
                                                              ...one,
                                                              cells: {
                                                                  ...one.cells,
                                                                  [column.key]: String(next),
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
                            <ChipRow align="buttons">
                                {extras
                                    .filter(({ key }) => !(key in item.cells))
                                    .map(({ key, l }) => (
                                        <Button
                                            key={key}
                                            variant="dashed"
                                            size="field"
                                            aria-label={t('Add {{a}} to item {{b}}', {
                                                a: l.toLowerCase(),
                                                b: index + 1,
                                            })}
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
                                            {t(l)}
                                        </Button>
                                    ))}
                            </ChipRow>
                        ) : null}
                    </ItemCard>
                ))}
                <ChipRow align="buttons">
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
                        {t('Add item')}
                    </Button>
                </ChipRow>
            </FormField>
            <FormGroup>
                <FormHeading title="Optional" detail="add only what you need" />
                {added.map((key) => (
                    <Fragment key={key}>
                        <FormField label={label(key)} inline={inline && key !== 'notes'}>
                            {key === 'notes' ? (
                                <Textarea
                                    {...area(key)}
                                    rows={3}
                                    placeholder={t('Thank you. Payment is due in 14 days.')}
                                />
                            ) : (
                                <ValidInput
                                    {...box(key)}
                                    type={key === 'deadline' ? 'date' : undefined}
                                />
                            )}
                        </FormField>
                        <ChipRow align="buttons">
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
                                    <SelectTrigger aria-label={t('Tax type')}>
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="exclusive">
                                            {t('Added on top')}
                                        </SelectItem>
                                        <SelectItem value="inclusive">
                                            {t('Included in the prices')}
                                        </SelectItem>
                                    </SelectContent>
                                </Select>
                            ) : null}
                            <Button variant="ghost" size="sm" onClick={() => drop(key)}>
                                <HugeiconsIcon icon={Cancel01Icon} />
                                {t('Remove {{a}}', { a: label(key).toLowerCase() })}
                            </Button>
                        </ChipRow>
                    </Fragment>
                ))}
                <ChipRow align="buttons">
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
                                {t(label(key))}
                            </Button>
                        ))}
                </ChipRow>
            </FormGroup>
        </>
    );
}

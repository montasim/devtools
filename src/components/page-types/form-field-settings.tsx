import { FieldGrid, FormField, FormHeading } from '@/components/ui/form-fields';
import { SearchSelect } from '@/components/ui/search-select';
import { Switch } from '@/components/ui/switch';
import { ValidInput } from '@/components/ui/valid-input';
import type { FormDraft } from '@/hooks/use-form-draft';
import {
    answerNames,
    FIELD_TYPES,
    hasAnswer,
    hasLength,
    hasOptions,
    hasPlaceholder,
    nameProblem,
    TYPE_NAMES,
    type FieldType,
    type FormFieldDef,
} from '@/lib/form-fields';
import { t } from '@/lib/language';

const CHOICES = FIELD_TYPES.map((type) => ({ value: type, label: TYPE_NAMES[type] }));
const EXAMPLES: Partial<Record<FieldType, string>> = {
    email: 'you@example.com',
    phone: '+1 555 0100',
    website: 'https://example.com',
    number: '10',
};

export function FormFieldSettings({ field, draft }: { field: FormFieldDef; draft: FormDraft }) {
    const { type } = field;
    const save = (next: Partial<FormFieldDef>) => draft.update(field.id, next);
    const answers = hasAnswer(field);
    const limits = hasLength(type)
        ? ['Fewest characters', 'Most characters']
        : type === 'number'
          ? ['Smallest', 'Largest']
          : undefined;
    const limit = (key: 'min' | 'max', label: string) => (
        <FormField label={label}>
            <ValidInput
                field={{ key, l: label, k: 'number', ...(hasLength(type) ? { min: 0 } : {}) }}
                value={field[key]}
                placeholder={t('No limit')}
                onSave={(next) =>
                    save({
                        [key]:
                            next === ''
                                ? undefined
                                : hasLength(type)
                                  ? Math.round(Number(next))
                                  : Number(next),
                    })
                }
            />
        </FormField>
    );
    return (
        <>
            <FormHeading title="Field" detail={TYPE_NAMES[type]} />
            <FormField label="Label">
                <ValidInput
                    field={{ key: 'label', l: 'Label', k: 'text' }}
                    value={field.label}
                    placeholder={t('What people are asked')}
                    needed
                    onSave={(label) => save({ label: String(label) })}
                />
            </FormField>
            <FormField label="Type" inline>
                <SearchSelect
                    label="Type"
                    value={type}
                    options={CHOICES}
                    onValueChange={(next) => {
                        const to = next as FieldType;
                        save({
                            type: to,
                            min: undefined,
                            max: undefined,
                            ...(to === 'section' ? { required: false } : {}),
                            ...(hasOptions(to) && !field.options.length
                                ? { options: ['Option 1', 'Option 2'] }
                                : {}),
                        });
                    }}
                />
            </FormField>
            {answers ? (
                <FormField label="Required" inline>
                    <Switch
                        aria-label={t('Required')}
                        checked={field.required}
                        onCheckedChange={(required) => save({ required })}
                    />
                </FormField>
            ) : null}
            {hasOptions(type) ? (
                <FormField label="Choices" hint="one on each line">
                    <ValidInput
                        multiline
                        needed
                        field={{ key: 'options', l: 'Choices', k: 'multiline' }}
                        value={field.options.join('\n')}
                        placeholder={t('Small\nMedium\nLarge')}
                        onSave={(text) => save({ options: String(text).split('\n') })}
                    />
                </FormField>
            ) : null}
            {hasPlaceholder(type) ? (
                <FormField label="Placeholder">
                    <ValidInput
                        field={{ key: 'placeholder', l: 'Placeholder', k: 'text' }}
                        value={field.placeholder}
                        placeholder={EXAMPLES[type] ?? t('An example answer')}
                        onSave={(placeholder) => save({ placeholder: String(placeholder) })}
                    />
                </FormField>
            ) : null}
            <FormField label="Help text">
                <ValidInput
                    field={{ key: 'hint', l: 'Help text', k: 'text' }}
                    value={field.hint}
                    placeholder={t('Shown under the field')}
                    onSave={(hint) => save({ hint: String(hint) })}
                />
            </FormField>
            {limits ? (
                <FieldGrid>
                    {limit('min', limits[0] ?? '')}
                    {limit('max', limits[1] ?? '')}
                </FieldGrid>
            ) : null}
            {answers ? (
                <FormField label="Name in the data">
                    <ValidInput
                        field={{ key: 'name', l: 'Name in the data', k: 'text' }}
                        value={field.name}
                        placeholder={answerNames(draft.form.fields)[field.id]}
                        problem={nameProblem(field.name)}
                        onSave={(name) => save({ name: String(name) })}
                    />
                </FormField>
            ) : null}
        </>
    );
}

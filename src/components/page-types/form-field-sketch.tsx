import { FieldBox, FieldHint, FieldMark, FieldMarks, FieldName } from '@/components/ui/form-canvas';
import { hasPlaceholder, optionsIn, type FormFieldDef } from '@/lib/form-fields';
import { t } from '@/lib/language';

const BLANKS: Partial<Record<FormFieldDef['type'], string>> = {
    dropdown: 'Choose…',
    date: 'Pick a date',
    time: 'Pick a time',
};

export function FormFieldSketch({ field }: { field: FormFieldDef }) {
    const { type, required } = field;
    const label = field.label.trim() || 'No label yet';
    const hint = field.hint.trim() ? <FieldHint>{t(field.hint)}</FieldHint> : null;
    if (type === 'section')
        return (
            <>
                <FieldName kind="section">{label}</FieldName>
                {hint}
            </>
        );
    if (type === 'checkbox')
        return (
            <>
                <FieldMark>
                    <FieldName required={required}>{label}</FieldName>
                </FieldMark>
                {hint}
            </>
        );
    return (
        <>
            <FieldName required={required}>{label}</FieldName>
            {type === 'single-choice' || type === 'multiple-choice' ? (
                <FieldMarks round={type === 'single-choice'} options={optionsIn(field)} />
            ) : (
                <FieldBox icon={type} tall={type === 'long-text'}>
                    {BLANKS[type] ?? (hasPlaceholder(type) ? field.placeholder : '')}
                </FieldBox>
            )}
            {hint}
        </>
    );
}

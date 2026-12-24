import { FormField, FormHeading } from '@/components/ui/form-fields';
import { ValidInput } from '@/components/ui/valid-input';
import type { FormDraft } from '@/hooks/use-form-draft';
import { actionProblem } from '@/lib/form-fields';

const SETTINGS = [
    { key: 'title', label: 'Title', hint: '', placeholder: 'Contact us' },
    { key: 'submit', label: 'Button text', hint: '', placeholder: 'Submit' },
    {
        key: 'action',
        label: 'Send answers to',
        hint: 'HTML only',
        placeholder: 'https://example.com/contact',
    },
] as const;

export function FormSettings({ draft }: { draft: FormDraft }) {
    return (
        <>
            <FormHeading title="Form" detail="the whole form" />
            {SETTINGS.map(({ key, label, hint, placeholder }) => (
                <FormField key={key} label={label} hint={hint}>
                    <ValidInput
                        field={{ key, l: label, k: 'text' }}
                        value={draft.form[key]}
                        placeholder={placeholder}
                        problem={key === 'action' ? actionProblem(draft.form.action) : undefined}
                        onSave={(value) => draft.change({ [key]: String(value) }, key)}
                    />
                </FormField>
            ))}
        </>
    );
}

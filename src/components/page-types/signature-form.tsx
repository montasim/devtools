import { Add01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { ChipRow } from '@/components/ui/design';
import { FormGroup, FormHeading } from '@/components/ui/form-fields';
import { SettingControl } from '@/components/ui/tool-settings';
import { SIGNATURE_TOOL, type SignatureValues } from '@/lib/signature/config';
import { fieldShown, ownFields } from '@/lib/tool-settings';
import { t } from '@/lib/language';

const GROUPS = [
    {
        title: 'Details',
        detail: 'empty fields are left out',
        keys: ['first', 'last', 'title', 'dept', 'company', 'companyUrl', 'pronouns', 'slogan'],
    },
    {
        title: 'Contact',
        detail: 'linked in the signature',
        keys: ['office', 'mobile', 'email', 'web', 'address'],
    },
    {
        title: 'Social profiles',
        detail: 'add the ones you use',
        keys: ['linkedin', 'github', 'x', 'facebook', 'instagram', 'youtube', 'whatsapp'],
    },
    {
        title: 'Photo',
        detail: 'must already be online',
        keys: ['photo', 'shape', 'photoSize', 'photoBorder'],
    },
    { title: 'Button', detail: 'uses your website if no link', keys: ['ctaText', 'ctaUrl'] },
    {
        title: 'Style',
        detail: 'colors, icons and slogan',
        keys: [
            'textColor',
            'linkColor',
            'showIcons',
            'contactIconStyle',
            'socialIconStyle',
            'sloganPosition',
            'sloganStyle',
        ],
    },
];

export function SignatureForm({
    values,
    place,
}: {
    values: SignatureValues;
    place: 'form' | 'panel';
}) {
    const fields = ownFields(SIGNATURE_TOOL);
    const icons = fields.filter((field) => field.key.startsWith('icon-'));
    const [opened, setOpened] = useState(false);
    const showIcons = opened || icons.some((field) => values[field.key]);
    return (
        <>
            {GROUPS.map((group) => (
                <FormGroup key={group.title}>
                    <FormHeading title={group.title} detail={group.detail} />
                    {fields
                        .filter(
                            (field) =>
                                group.keys.includes(field.key) && fieldShown(field, fields, values),
                        )
                        .map((field) => (
                            <SettingControl key={field.key} field={field} place={place} />
                        ))}
                </FormGroup>
            ))}
            <FormGroup>
                <FormHeading title="Your own icons" detail="web addresses of images" />
                {showIcons ? (
                    icons.map((field) => (
                        <SettingControl key={field.key} field={field} place={place} />
                    ))
                ) : (
                    <ChipRow align="buttons">
                        <Button variant="dashed" size="field" onClick={() => setOpened(true)}>
                            <HugeiconsIcon icon={Add01Icon} />
                            {t('Use your own icons')}
                        </Button>
                    </ChipRow>
                )}
            </FormGroup>
        </>
    );
}

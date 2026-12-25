import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { ResultPanel } from '@/components/ui/figures';
import { FormField } from '@/components/ui/form-fields';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/typography';
import { t } from '@/lib/language';

export function PdfPassword({
    name,
    problem,
    busy,
    onOpen,
}: {
    name: string;
    problem?: string;
    busy: boolean;
    onOpen: (password: string) => void;
}) {
    const [password, setPassword] = useState('');
    const open = () => {
        if (password && !busy) onOpen(password);
    };
    return (
        <ResultPanel narrow>
            <FormField label={t('Password for {{a}}', { a: name })} missing={problem}>
                <Input
                    type="password"
                    width="full"
                    autoComplete="off"
                    aria-label={t('PDF password')}
                    placeholder={t('The password it opens with')}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    onKeyDown={(event) => {
                        if (event.key === 'Enter') open();
                    }}
                />
            </FormField>
            <Text size="xs" tone="muted">
                {t('It is used on this device to open the PDF, and is not kept.')}
            </Text>
            <Button variant="primary" size="sm" disabled={!password || busy} onClick={open}>
                {busy ? t('Opening the PDF') : t('Open PDF')}
            </Button>
        </ResultPanel>
    );
}

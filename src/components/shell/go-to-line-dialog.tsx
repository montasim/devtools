import { useState } from 'react';
import { z } from 'zod';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { OverlayDialog, OverlayText } from '@/components/ui/overlays';
import { t } from '@/lib/language';

export function GoToLineDialog({
    open,
    lines,
    onClose,
    onGo,
}: {
    open: boolean;
    lines: number;
    onClose: () => void;
    onGo: (line: number) => void;
}) {
    const [value, setValue] = useState('');
    const read = z.coerce.number().int().min(1).max(lines).safeParse(value);
    const valid = read.success;
    const go = () => {
        if (!read.success) return;
        onGo(read.data);
        setValue('');
        onClose();
    };
    return (
        <OverlayDialog
            open={open}
            onOpenChange={(next) => {
                if (!next) onClose();
            }}
            title="Go to line"
            width={340}
            action={
                <Button variant="primary" size="sm" disabled={!valid} onClick={go}>
                    {t('Go')}
                </Button>
            }
        >
            <Input
                autoFocus
                inputMode="numeric"
                aria-label={t('Line number')}
                placeholder={`1 to ${lines}`}
                value={value}
                aria-invalid={(value !== '' && !valid) || undefined}
                onChange={(event) => setValue(event.target.value.replace(/\D/g, ''))}
                onKeyDown={(event) => {
                    if (event.key === 'Enter') go();
                }}
            />
            <OverlayText>
                {lines
                    ? t('This page has {{a}} lines.', { a: lines })
                    : t('This page has no numbered lines.')}
            </OverlayText>
        </OverlayDialog>
    );
}

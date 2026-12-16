import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { OverlayDialog, OverlayText } from '@/components/ui/overlays';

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
    const line = Number(value);
    const valid = Number.isInteger(line) && line >= 1 && line <= lines;
    const go = () => {
        if (!valid) return;
        onGo(line);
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
                    Go
                </Button>
            }
        >
            <Input
                autoFocus
                inputMode="numeric"
                aria-label="Line number"
                placeholder={`1 to ${lines}`}
                value={value}
                onChange={(event) => setValue(event.target.value.replace(/\D/g, ''))}
                onKeyDown={(event) => {
                    if (event.key === 'Enter') go();
                }}
            />
            <OverlayText>
                {lines ? `This page has ${lines} lines.` : 'This page has no numbered lines.'}
            </OverlayText>
        </OverlayDialog>
    );
}

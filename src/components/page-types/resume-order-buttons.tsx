import { ArrowDown01Icon, ArrowUp01Icon, Delete02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { Button } from '@/components/ui/button';
import { ControlRow } from '@/components/ui/figures';
import { t } from '@/lib/language';

export function ResumeOrderButtons({
    name,
    at,
    count,
    onMove,
    onRemove,
}: {
    name: string;
    at: number;
    count: number;
    onMove: (to: number) => void;
    onRemove?: () => void;
}) {
    return (
        <ControlRow>
            <Button
                variant="ghost"
                size="mini"
                aria-label={t('Move {{a}} up', { a: name })}
                disabled={at === 0}
                onClick={() => onMove(at - 1)}
            >
                <HugeiconsIcon icon={ArrowUp01Icon} />
            </Button>
            <Button
                variant="ghost"
                size="mini"
                aria-label={t('Move {{a}} down', { a: name })}
                disabled={at === count - 1}
                onClick={() => onMove(at + 1)}
            >
                <HugeiconsIcon icon={ArrowDown01Icon} />
            </Button>
            {onRemove ? (
                <Button
                    variant="ghost"
                    size="mini"
                    aria-label={t('Remove {{a}}', { a: name })}
                    onClick={onRemove}
                >
                    <HugeiconsIcon icon={Delete02Icon} />
                </Button>
            ) : null}
        </ControlRow>
    );
}

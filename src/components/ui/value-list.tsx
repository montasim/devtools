import { Copy01Icon, Tick02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import { ValueSkeleton } from '@/components/ui/skeleton';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { t } from '@/lib/language';

function ValueRow({ index, value, like }: { index: number; value: string; like: string }) {
    const [copied, setCopied] = useState(false);
    useEffect(() => {
        if (!copied) return;
        const timer = setTimeout(() => setCopied(false), 1600);
        return () => clearTimeout(timer);
    }, [copied]);
    const label = copied ? 'Copied' : `Copy ${index + 1}`;
    return (
        <li className="group flex items-center gap-2 rounded-md py-0.5 ps-2.5 pe-1 hover:bg-secondary">
            <span
                data-line-number
                className="w-5 flex-none font-mono text-xs text-muted-foreground opacity-60 select-none"
            >
                {index + 1}
            </span>
            <output className="min-w-0 flex-1 code-text [overflow-wrap:anywhere] text-foreground">
                {value || <ValueSkeleton like={like} />}
            </output>
            <Tooltip>
                <TooltipTrigger asChild>
                    <Button
                        variant="ghost"
                        size="icon"
                        aria-label={t(label)}
                        aria-live="polite"
                        onClick={() =>
                            void navigator.clipboard.writeText(value).then(() => setCopied(true))
                        }
                    >
                        <HugeiconsIcon icon={copied ? Tick02Icon : Copy01Icon} />
                    </Button>
                </TooltipTrigger>
                <TooltipContent>{t(label)}</TooltipContent>
            </Tooltip>
        </li>
    );
}

function ValueList({ values, like = '' }: { values: string[]; like?: string }) {
    return (
        <ol
            aria-label={t('Generated values')}
            className="m-0 grid list-none gap-0.5 rounded-lg border border-border bg-muted p-1"
        >
            {values.map((value, index) => (
                <ValueRow key={`${index}:${value}`} index={index} value={value} like={like} />
            ))}
        </ol>
    );
}

export { ValueList };

import { ViewIcon, ViewOffIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { CodeBlock, CopyButton } from '@/components/ui/code';
import { SecretSkeleton } from '@/components/ui/secret-skeleton';

function KeyBlock({
    label,
    text = '',
    secret,
    waiting,
}: {
    label: string;
    text?: string;
    secret?: boolean;
    waiting?: string[];
}) {
    const [shown, setShown] = useState(false);
    const open = !secret || shown;
    return (
        <section aria-label={label} className="grid min-w-0 gap-1.5">
            <div className="flex items-center gap-2">
                <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
                    {label}
                </span>
                {secret ? (
                    <Button variant="ghost" size="sm" onClick={() => setShown(!shown)}>
                        <HugeiconsIcon icon={shown ? ViewOffIcon : ViewIcon} />
                        {shown ? 'Hide' : 'Show'}
                    </Button>
                ) : null}
                <CopyButton text={text} />
            </div>
            {open && waiting ? (
                <SecretSkeleton look="list" lines={waiting} numbered={false} />
            ) : open ? (
                <CodeBlock lines={text.trimEnd().split('\n')} boxed wrap numbered={false} />
            ) : (
                <div className="rounded-lg border border-border bg-muted px-2.5 py-2 font-mono text-xs leading-[1.75] text-muted-foreground">
                    Hidden · press Show to see it, or Copy or download it
                </div>
            )}
        </section>
    );
}

export { KeyBlock };

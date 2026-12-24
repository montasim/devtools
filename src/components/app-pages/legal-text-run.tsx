import { Fragment } from 'react';

import { LegalLink } from '@/components/ui/misc-pages';
import type { LegalText } from '@/lib/legal-content';

export function LegalTextRun({ text }: { text: LegalText[] }) {
    return (
        <>
            {text.map((part, index) =>
                typeof part === 'string' ? (
                    <Fragment key={index}>{part}</Fragment>
                ) : (
                    <LegalLink key={index} href={part.href}>
                        {part.label}
                    </LegalLink>
                ),
            )}
        </>
    );
}

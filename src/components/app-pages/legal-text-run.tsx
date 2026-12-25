import { Fragment } from 'react';

import { LegalLink } from '@/components/ui/misc-pages';
import type { LegalText } from '@/lib/legal-content';
import { t } from '@/lib/language';

export function LegalTextRun({ text }: { text: LegalText[] }) {
    return (
        <>
            {text.map((part, index) =>
                typeof part === 'string' ? (
                    <Fragment key={index}>{t(part)}</Fragment>
                ) : (
                    <LegalLink key={index} href={part.href}>
                        {t(part.label)}
                    </LegalLink>
                ),
            )}
        </>
    );
}

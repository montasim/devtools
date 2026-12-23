import { useEffect, useState } from 'react';

import { idleContext } from '@/tools/define';
import { reading } from '@/tools/images/options';
import { isPdf } from '@/tools/pdf/report';

export function usePdfCopy({ name, blob }: { name: string; blob: Blob }) {
    const [made, setMade] = useState<{ of: Blob; pdf?: Blob; failed?: boolean }>();
    useEffect(() => {
        if (isPdf(blob)) return;
        let current = true;
        void import('@/tools/pdf/any-file')
            .then(({ anyToPdf }) =>
                anyToPdf(
                    new File([blob], name, { type: blob.type }),
                    reading({ paper: 'A5' }),
                    idleContext(),
                ),
            )
            .then(
                ({ files }) => current && setMade({ of: blob, pdf: files[0]?.blob }),
                () => current && setMade({ of: blob, failed: true }),
            );
        return () => {
            current = false;
        };
    }, [name, blob]);
    if (isPdf(blob)) return { pdf: blob, failed: false };
    return made?.of === blob
        ? { pdf: made.pdf, failed: made.failed === true }
        : { pdf: undefined, failed: false };
}

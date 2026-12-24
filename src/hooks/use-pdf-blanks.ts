import { useEffect, useState } from 'react';

import { usePdfJob } from '@/hooks/use-pdf-job';
import { findBlanks } from '@/tools/pdf/blanks';
import type { FormField } from '@/tools/pdf/marks';
import type { PdfMark } from '@/tools/pdf/options';

const NO_FIELDS: FormField[] = [];

export function usePdfBlanks(file: File | undefined) {
    const read = usePdfJob('form-fields', file);
    const [found, setFound] = useState<{ file: File; blanks: PdfMark[] }>();
    const json = read?.result?.table?.rows[0]?.[0];
    const fields = json && json !== '[]' ? json : undefined;
    const searches = Boolean(file && read && !fields);
    useEffect(() => {
        if (!file || !searches) return;
        let current = true;
        void findBlanks(file).then(
            (blanks) => current && setFound({ file, blanks }),
            () => current && setFound({ file, blanks: [] }),
        );
        return () => {
            current = false;
        };
    }, [file, searches]);
    const blanks = found && found.file === file ? found.blanks : undefined;
    return {
        fields: fields ? (JSON.parse(fields) as FormField[]) : NO_FIELDS,
        blanks,
        ready: Boolean(fields || blanks),
    };
}

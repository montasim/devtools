import { useEffect, useState } from 'react';

import { idleContext } from '@/tools/define';
import { pdfJob } from '@/tools/pdf/jobs';
import type { PdfResult } from '@/tools/pdf/report';
import { runInWorker } from '@/tools/worker-pool';

export function usePdfJob(id: string, file: File | undefined) {
    const [done, setDone] = useState<{ file: File; id: string; result?: PdfResult }>();
    useEffect(() => {
        if (!file || !id) return;
        let current = true;
        void runInWorker(pdfJob(id), [file], {}, idleContext()).then(
            (result) => current && setDone({ file, id, result: result as PdfResult }),
            () => current && setDone({ file, id }),
        );
        return () => {
            current = false;
        };
    }, [id, file]);
    return done && done.file === file && done.id === id ? done : undefined;
}

import { useMemo, useState } from 'react';

import { usePdfDocuments } from '@/hooks/use-pdf-document';
import { idleContext, ToolError } from '@/tools/define';
import { pdfJob } from '@/tools/pdf/jobs';
import type { PdfResult } from '@/tools/pdf/report';
import { runInWorker } from '@/tools/worker-pool';

const NONE: File[] = [];

const isLocked = (error: unknown) => error instanceof Error && error.name === 'PasswordException';

const pdfOnly = (files: File[]) =>
    files.filter((file) => file.type === 'application/pdf' || /\.pdf$/i.test(file.name));

export function usePdfFiles(files: File[], asks = true, allPdf = true) {
    const [opened, setOpened] = useState<ReadonlyMap<File, File>>(new Map());
    const [problem, setProblem] = useState<string>();
    const [busy, setBusy] = useState(false);
    const usable = useMemo(
        () => (files.length ? files.map((file) => opened.get(file) ?? file) : NONE),
        [files, opened],
    );
    const pdfs = useMemo(() => (allPdf ? usable : pdfOnly(usable)), [allPdf, usable]);
    const docs = usePdfDocuments(pdfs);
    const lockedAt = docs.findIndex((one) => isLocked(one?.error));
    const locked = pdfs[lockedAt];
    const broken = docs.find((one) => one?.error && !isLocked(one.error))?.error;
    const unlock = async (password: string) => {
        if (!locked) return;
        setBusy(true);
        setProblem(undefined);
        try {
            const result = (await runInWorker(
                pdfJob('open-locked'),
                [locked],
                { password },
                idleContext(),
            )) as PdfResult;
            const [made] = result.files;
            if (!made) return;
            const file = new File([made.blob], locked.name, { type: 'application/pdf' });
            setOpened((kept) => new Map([...kept, [locked, file]]));
        } catch (error) {
            setProblem(
                error instanceof ToolError ? error.detail : 'Check the password and try again.',
            );
        } finally {
            setBusy(false);
        }
    };
    return {
        files: usable,
        docs,
        broken,
        locked: asks ? locked : undefined,
        sealed: Boolean(locked),
        unlock,
        problem,
        busy,
    };
}

import { useEffect, useState } from 'react';

import { openPdf, paperName, pdfPageSize, type PdfDocument } from '@/lib/pdf-view';

type Opened = { file: Blob; doc?: PdfDocument; error?: unknown };

const keep = (list: Opened[], next: Opened) =>
    list.some((one) => one.file === next.file && one.doc === next.doc && one.error === next.error)
        ? list
        : [...list.filter((one) => one.file !== next.file), next];

export function usePdfDocuments(files: readonly Blob[]) {
    const [opened, setOpened] = useState<Opened[]>([]);
    useEffect(() => {
        let current = true;
        for (const file of files)
            void openPdf(file).then(
                (doc) => current && setOpened((list) => keep(list, { file, doc })),
                (error: unknown) => current && setOpened((list) => keep(list, { file, error })),
            );
        return () => {
            current = false;
        };
    }, [files]);
    return files.map((file) => opened.find((one) => one.file === file));
}

export function usePdfDocument(file: Blob | undefined) {
    const [state, setState] = useState<Opened>();
    useEffect(() => {
        if (!file) return;
        let current = true;
        void openPdf(file).then(
            (doc) => current && setState({ file, doc }),
            (error: unknown) => current && setState({ file, error }),
        );
        return () => {
            current = false;
        };
    }, [file]);
    return file && state?.file === file ? state : undefined;
}

export function usePdfPaper(doc: PdfDocument | undefined) {
    const [paper, setPaper] = useState<{ doc: PdfDocument; name: string }>();
    useEffect(() => {
        if (!doc) return;
        let current = true;
        void pdfPageSize(doc, 1).then(
            (size) => current && setPaper({ doc, name: paperName(size.width, size.height) }),
        );
        return () => {
            current = false;
        };
    }, [doc]);
    return doc && paper?.doc === doc ? paper.name : undefined;
}

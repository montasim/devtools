import { ArrowExpand01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import type { PDFDocumentProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { useImageUrl } from '@/features/image/image-viewer';
import { WorkSkeleton } from '@/features/security/components/skeletons';

import { openPdf, renderPdfPage } from './pdf-render';

/** The source and output can both be reviewed without leaving the workflow. */
export function PdfPreview({
    file,
    password,
    title,
}: {
    file: File;
    password?: string;
    title: string;
}) {
    const pdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
    const [open, setOpen] = useState(false);
    const [index, setIndex] = useState(0);
    const [loaded, setLoaded] = useState<{
        file: File;
        password?: string;
        doc?: PDFDocumentProxy;
        error?: string;
    }>();
    const current = loaded?.file === file && loaded.password === password ? loaded : undefined;
    const doc = current?.doc;
    const page = Math.min(index, (doc?.numPages ?? 1) - 1);
    const [picture, setPicture] = useState<{
        doc: PDFDocumentProxy;
        page: number;
        image?: File;
    }>();
    const rendered = picture?.doc === doc && picture?.page === page ? picture : undefined;
    const url = useImageUrl(pdf ? rendered?.image : file);

    useEffect(() => {
        if (!pdf) return;
        let active = true;
        let opened: PDFDocumentProxy | undefined;
        void (async () => {
            const next = await openPdf(new Uint8Array(await file.arrayBuffer()), password);
            if (!active) {
                await next.loadingTask.destroy();
                return;
            }
            opened = next;
            setLoaded({ file, password, doc: next });
        })().catch((error: unknown) => {
            if (active)
                setLoaded({
                    file,
                    password,
                    error:
                        error instanceof Error && error.name === 'PasswordException'
                            ? 'Enter the PDF password in the toolbar to see the preview.'
                            : 'This PDF could not be previewed.',
                });
        });
        return () => {
            active = false;
            void opened?.loadingTask.destroy().catch(() => {});
        };
    }, [file, password, pdf]);

    useEffect(() => {
        if (!doc) return;
        let active = true;
        void renderPdfPage(doc, page, 'png', 144, 1800).then(
            (image) => {
                if (active)
                    setPicture({
                        doc,
                        page,
                        image: new File([image], 'preview.png', { type: 'image/png' }),
                    });
            },
            () => {
                if (active) setPicture({ doc, page });
            },
        );
        return () => {
            active = false;
        };
    }, [doc, page]);

    const error =
        current?.error ??
        (rendered && !rendered.image ? 'This page could not be previewed.' : undefined);
    const navigation = doc && doc.numPages > 1 && (
        <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" disabled={page === 0} onClick={() => setIndex(page - 1)}>
                Previous
            </Button>
            <span className="text-xs tabular-nums" aria-live="polite">
                Page {page + 1} of {doc.numPages}
            </span>
            <Button
                size="sm"
                disabled={page + 1 === doc.numPages}
                onClick={() => setIndex(page + 1)}
            >
                Next
            </Button>
        </div>
    );
    const preview = (full: boolean) =>
        url ? (
            <img
                src={url}
                alt={title + (pdf ? ' · page ' + (page + 1) : '')}
                className={
                    full
                        ? 'mx-auto max-h-full max-w-full object-contain'
                        : 'mx-auto max-h-[56vh] max-w-full rounded object-contain shadow-soft'
                }
            />
        ) : error ? (
            <p className="py-3 text-center text-sm text-slate-600 dark:text-slate-300">{error}</p>
        ) : (
            <WorkSkeleton kind="image" label={'Preparing ' + title.toLowerCase()} />
        );
    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <section aria-label={title} className="min-w-0 px-4 pb-4">
                <div className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <h3 className="text-sm font-semibold">{title}</h3>
                    <div className="flex flex-wrap items-center gap-2">
                        {navigation}
                        <DialogTrigger asChild>
                            <Button size="sm" disabled={!url}>
                                <HugeiconsIcon icon={ArrowExpand01Icon} />
                                Full screen
                            </Button>
                        </DialogTrigger>
                    </div>
                </div>
                <div className="grid min-h-32 place-items-center rounded-lg bg-slate-50 p-3 dark:bg-white/5">
                    {!open && preview(false)}
                </div>
            </section>
            <DialogContent
                aria-describedby={undefined}
                className="flex h-dvh max-h-dvh w-screen flex-col rounded-none p-4"
            >
                <div className="flex flex-wrap items-center gap-3 pr-12">
                    <DialogTitle>{title}</DialogTitle>
                    {navigation}
                </div>
                <div className="grid min-h-0 flex-1 place-items-center overflow-auto">
                    {preview(true)}
                </div>
            </DialogContent>
        </Dialog>
    );
}

import type { PDFDocumentProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { useEffect, useState } from 'react';

import { cn } from '@/lib/utils';

import { renderPdfPage } from './pdf-render';

/**
 * The reader's page column: a small picture of every page, rendered one after another, with the
 * page number and a count of what is marked on it. Selecting one opens that page.
 */
export function PageThumbnails({
    document,
    page,
    onPage,
    marks = {},
}: {
    document: PDFDocumentProxy;
    page: number;
    onPage: (page: number) => void;
    /** Areas marked on each page (1-based), shown as a badge. */
    marks?: Record<number, number>;
}) {
    const [urls, setUrls] = useState<{ doc: PDFDocumentProxy; list: string[] }>({
        doc: document,
        list: [],
    });
    useEffect(() => {
        let live = true;
        const made: string[] = [];
        void (async () => {
            for (let index = 0; index < document.numPages && live; index++) {
                const blob = await renderPdfPage(document, index, 'jpeg', 36, 160, 0.8).catch(
                    () => undefined,
                );
                if (!live || !blob) continue;
                made[index] = URL.createObjectURL(blob);
                setUrls({ doc: document, list: [...made] });
            }
        })();
        return () => {
            live = false;
            made.forEach((url) => url && URL.revokeObjectURL(url));
        };
    }, [document]);
    const list = urls.doc === document ? urls.list : [];
    return (
        <nav
            aria-label="Pages"
            className="hidden w-28 shrink-0 overflow-y-auto border-r border-line bg-surface p-2 md:block"
        >
            <ol className="m-0 grid list-none gap-2.5 p-0">
                {Array.from({ length: document.numPages }, (_, index) => {
                    const number = index + 1;
                    return (
                        <li key={number}>
                            <button
                                type="button"
                                aria-label={`Page ${number}`}
                                aria-current={number === page ? 'page' : undefined}
                                onClick={() => onPage(number)}
                                className="grid w-full justify-items-center gap-1 text-[11px] text-subtle"
                            >
                                <span
                                    className={cn(
                                        'relative grid aspect-[3/4] w-full place-items-center overflow-hidden rounded border bg-white',
                                        number === page
                                            ? 'border-brand ring-2 ring-brand/30'
                                            : 'border-line',
                                    )}
                                >
                                    {list[index] ? (
                                        <img
                                            alt=""
                                            src={list[index]}
                                            className="size-full object-contain"
                                        />
                                    ) : (
                                        <span className="sk size-full" />
                                    )}
                                    {!!marks[number] && (
                                        <span className="absolute top-1 right-1 rounded bg-slate-900 px-1 text-[10px] text-white">
                                            {marks[number]}
                                        </span>
                                    )}
                                </span>
                                {number}
                            </button>
                        </li>
                    );
                })}
            </ol>
        </nav>
    );
}

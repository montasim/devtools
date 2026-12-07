import { File01Icon } from '@hugeicons/core-free-icons';
import { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Setting } from '@/features/design/setting';
import type { DesignValues } from '@/features/design/specs';
import { useImageUrl } from '@/features/image/image-viewer';
import { CopyChip } from '@/features/json/components/result/cards-view';
import { NoMatches } from '@/features/json/components/result/states';
import type { DownloadFormat } from '@/features/json/download/formats';
import { downloadFile } from '@/features/security/components/local-file-page';
import { ToolError } from '@/features/security/components/security-results';
import {
    Bar,
    Empty,
    Motion,
    SecretBox,
    SplitDownload,
} from '@/features/security/components/security-ui';
import { WorkSkeleton } from '@/features/security/components/skeletons';

import { PDF_MAX_BYTES } from './limits';
import { PdfEditorPage } from './pdf-editor-page';
import { inspectPdf } from './pdf-inspection';
import { convertOffice } from './pdf-office';
import { processPdfPages } from './pdf-page-operations';
import { PdfReaderPage } from './pdf-reader-page';
import { openPdf, renderPdfPage } from './pdf-render';
import { PdfWorkspace } from './pdf-source-panel';
import type { PdfOutput } from './pdf-workflow-io';
import {
    EDIT_PDF,
    INSPECT_PDF,
    PDF_FIELDS,
    READ_PDF,
    acceptsManyPdfs,
    defaultsForPdf,
    pdfWorkflowSlug,
    pdfVisibleFields,
    type PdfWorkflow,
    type PdfWorkflowTask,
} from './pdf-workflows';

const office = ['word-to-pdf', 'powerpoint-to-pdf', 'html-to-pdf'];
const multiRequired = ['compare', 'interleave', 'merge'];
const minFiles = (slug: PdfWorkflow) => (multiRequired.includes(slug) ? 2 : 1);
const hasPassword = (slug: PdfWorkflow) => !office.includes(slug) && slug !== 'images-to-pdf';
function sanitizeSettings(slug: PdfWorkflow, values: DesignValues) {
    return Object.fromEntries(
        (PDF_FIELDS[slug] ?? []).map((field) => {
            const value = values[field.key];
            if (field.kind !== 'number') return [field.key, value ?? field.initial];
            const current =
                typeof value === 'number' && Number.isFinite(value) ? value : field.initial;
            return [field.key, Math.max(field.min, Math.min(field.max, Math.round(current)))];
        }),
    );
}

function Preview({ file }: { file: File }) {
    const [rendered, setRendered] = useState<{ source: File; image?: File }>();
    const pdf = file.type === 'application/pdf';
    useEffect(() => {
        if (!pdf) return;
        let active = true;
        void (async () => {
            const doc = await openPdf(new Uint8Array(await file.arrayBuffer()));
            try {
                if (!active) return;
                const blob = await renderPdfPage(doc, 0, 'png', 96, 1000);
                if (active)
                    setRendered({
                        source: file,
                        image: new File([blob], 'preview.png', { type: 'image/png' }),
                    });
            } finally {
                await doc.loadingTask.destroy();
            }
        })().catch(() => {
            if (active) setRendered({ source: file });
        });
        return () => {
            active = false;
        };
    }, [file, pdf]);
    const url = useImageUrl(pdf ? (rendered?.source === file ? rendered.image : undefined) : file);
    if (pdf && rendered?.source !== file)
        return <WorkSkeleton kind="image" label="Preparing PDF preview" />;
    return url ? (
        <figure className="grid justify-items-center p-4">
            <img
                src={url}
                alt="Result preview"
                className="max-h-[62vh] max-w-full rounded object-contain shadow-soft"
            />
        </figure>
    ) : null;
}

function PdfProcessor({ task, slug }: { task: PdfWorkflowTask; slug: PdfWorkflow }) {
    const [files, setFiles] = useState<File[]>([]);
    const [values, setValues] = useState(() => defaultsForPdf(slug));
    const [password, setPassword] = useState('');
    const [source, setSource] = useState('');
    const [query, setQuery] = useState('');
    const [error, setError] = useState('');
    const [working, setWorking] = useState(false);
    const [result, setResult] = useState<PdfOutput>();
    const [generation, setGeneration] = useState(0);
    const active = useRef<AbortController>(null);
    useEffect(() => () => active.current?.abort(), []);
    function invalidate() {
        active.current?.abort();
        setWorking(false);
        setResult(undefined);
        setQuery('');
        setError('');
    }
    function pick(incoming: File[]) {
        if (!incoming.length) return;
        const next = acceptsManyPdfs(slug) ? [...files, ...incoming] : incoming.slice(0, 1);
        if (next.length > (slug === 'interleave' ? 2 : 100)) {
            setError(slug === 'interleave' ? 'Choose two PDF scans.' : 'Choose up to 100 files.');
            return;
        }
        if (next.reduce((sum, file) => sum + file.size, 0) > PDF_MAX_BYTES) {
            setError('Choose files totaling 100 MB or less.');
            return;
        }
        invalidate();
        setFiles(next);
    }
    async function run() {
        const work = new AbortController();
        active.current?.abort();
        active.current = work;
        setWorking(true);
        setError('');
        setResult(undefined);
        try {
            const input = sanitizeSettings(slug, values);
            const output = office.includes(slug)
                ? await convertOffice(slug, files[0], source, work.signal)
                : INSPECT_PDF.includes(slug) || slug === 'to-html'
                  ? await inspectPdf(slug, files[0], password, work.signal)
                  : await processPdfPages(slug, files, input, password, work.signal);
            if (work.signal.aborted) return;
            if (slug === 'metadata-info' && input.metadataAction === 'Read' && output.rows) {
                const fields = Object.fromEntries(
                    output.rows
                        .filter((row) =>
                            ['title', 'author', 'subject', 'keywords', 'creator'].includes(
                                row.label.toLowerCase(),
                            ),
                        )
                        .map((row) => [row.label.toLowerCase(), row.value]),
                );
                setValues((old) => ({ ...old, ...fields }));
            }
            setResult(output);
            setGeneration((old) => old + 1);
        } catch (cause) {
            if (!work.signal.aborted) setError((cause as Error).message);
        } finally {
            if (!work.signal.aborted) setWorking(false);
        }
    }
    const report = result?.rows?.map(({ label, value }) => label + ': ' + value).join('\n') ?? '';
    const formats: DownloadFormat[] =
        result?.files?.map((file, index) => ({
            ...downloadFile(file),
            id: file.name,
            isDefault: index === 0,
            label: slug === 'attachments' && index > 0 ? file.name : downloadFile(file).label,
        })) ?? [];
    if (result?.print)
        formats.push({
            id: 'print',
            label: 'Print to PDF',
            file: 'document.pdf',
            icon: File01Icon,
            group: 'Documents',
            hint: 'Choose Save as PDF in the print dialog',
            isDefault: true,
            print: () => result.print!,
        });
    const needle = query.trim().toLowerCase();
    const visible = result?.rows?.filter(({ label, value }) =>
        (label + ' ' + value).toLowerCase().includes(needle),
    );
    const first = result?.files?.[0];
    const preview =
        result?.preview ??
        (first && (first.type.startsWith('image/') || first.type === 'application/pdf')
            ? first
            : undefined);
    const outputFields = pdfVisibleFields(slug, values);
    const needsUpload = files.length < minFiles(slug) && !(slug === 'html-to-pdf' && source.trim());
    const runButton = (
        <Button
            variant="primary"
            size="sm"
            disabled={
                working ||
                (files.length < minFiles(slug) && !(slug === 'html-to-pdf' && source.trim()))
            }
            onClick={() => void run()}
        >
            {INSPECT_PDF.includes(slug)
                ? 'Inspect PDF'
                : slug === 'metadata-info' && values.metadataAction === 'Read'
                  ? 'Read metadata'
                  : office.includes(slug)
                    ? 'Prepare PDF'
                    : 'Process PDF'}
        </Button>
    );
    const settings = outputFields.map((field) => (
        <Setting
            key={field.key}
            field={field}
            value={values[field.key] ?? field.initial}
            set={(value) => {
                invalidate();
                setValues((old) => ({ ...old, [field.key]: value }));
            }}
        />
    ));
    return (
        <PdfWorkspace
            task={task}
            files={files}

            pick={pick}
            remove={(i) => {
                invalidate();
                setFiles(files.filter((_, index) => index !== i));
            }}
            move={
                acceptsManyPdfs(slug)
                    ? (i, step) => {
                          const next = files.slice();
                          [next[i], next[i + step]] = [next[i + step], next[i]];
                          invalidate();
                          setFiles(next);
                      }
                    : undefined
            }
            needsUpload={needsUpload}
            title="Result"
            settings={
                outputFields.length > 0 && outputFields.length <= 3 ? (
                    <div
                        data-guide="pdf-settings"
                        className="flex min-w-0 flex-wrap items-center justify-end gap-2"
                    >
                        {settings}
                    </div>
                ) : undefined
            }
            actions={
                <>
                    {runButton}
                    {report && <CopyChip text={report} what="PDF report" />}
                    {formats.length > 0 && <SplitDownload formats={formats} />}
                </>
            }
            options={
                <>
                    {slug === 'html-to-pdf' && (
                        <label className="grid gap-2 p-4 text-sm font-medium">
                            HTML source
                            <textarea
                                value={source}
                                maxLength={500000}
                                onChange={(event) => {
                                    invalidate();
                                    setSource(event.target.value);
                                }}
                                className="min-h-48 w-full rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs dark:border-white/10 dark:bg-white/5"
                                placeholder="<h1>Document</h1>"
                            />
                        </label>
                    )}
                    {hasPassword(slug) && (
                        <Bar>
                            <SecretBox
                                label="PDF password"
                                value={password}
                                placeholder="Optional"
                                onChange={(value) => {
                                    invalidate();
                                    setPassword(value);
                                }}
                            />
                        </Bar>
                    )}
                    {outputFields.length > 3 && (
                        <div data-guide="pdf-settings">
                            <Bar>{settings}</Bar>
                        </div>
                    )}
                </>
            }
        >
            {error && <ToolError message={error} />}
            {working ? (
                <WorkSkeleton kind="files" label="Processing PDF" />
            ) : !result && needsUpload ? null : (
                <Motion motionKey={String(generation)} className="flex min-h-0 flex-1 flex-col">
                    {!result ? (
                        <Empty task={task} title="Result will appear here">
                            Choose{' '}
                            {office.includes(slug) ? 'the source document' : 'the local files'} and
                            run the tool.
                        </Empty>
                    ) : result.empty ? (
                        <NoMatches title={result.summary}>
                            Try a document with the content this tool reads.
                        </NoMatches>
                    ) : (
                        <>
                            <p className="px-4 py-3 text-sm font-medium" role="status">
                                {result.summary}
                            </p>
                            {result.print && (
                                <iframe
                                    title="Print preview"
                                    sandbox=""
                                    srcDoc={result.print}
                                    className="min-h-80 w-full border-t border-slate-200 bg-white dark:border-white/10"
                                />
                            )}
                            {preview && <Preview file={preview} />}
                            {result.rows && result.rows.length > 5 && (
                                <Bar>
                                    <Input
                                        type="search"
                                        aria-label="Filter report"
                                        placeholder="Filter report"
                                        value={query}
                                        onChange={(event) => setQuery(event.target.value)}
                                    />
                                </Bar>
                            )}
                            {visible?.length ? (
                                <dl className="sec-cascade divide-y divide-slate-100 dark:divide-white/10">
                                    {visible.map(({ label, value }, i) => (
                                        <div key={i} className="grid gap-1 px-4 py-2 text-sm">
                                            <dt className="wrap-anywhere font-medium">{label}</dt>
                                            <dd className="wrap-anywhere text-xs text-slate-500">
                                                {value || '—'}
                                            </dd>
                                        </div>
                                    ))}
                                </dl>
                            ) : needle ? (
                                <NoMatches>Change or clear the filter.</NoMatches>
                            ) : null}
                        </>
                    )}
                </Motion>
            )}
        </PdfWorkspace>
    );
}

export default function PdfWorkflowPage({ task }: { task: PdfWorkflowTask }) {
    const slug = pdfWorkflowSlug(task);
    if (EDIT_PDF.includes(slug)) return <PdfEditorPage task={task} />;
    if (READ_PDF.includes(slug)) return <PdfReaderPage task={task} />;
    return <PdfProcessor task={task} slug={slug} />;
}

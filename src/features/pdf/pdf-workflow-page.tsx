import { File01Icon, Image01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Setting } from '@/features/design/setting';
import type { DesignValues } from '@/features/design/specs';
import { CopyChip } from '@/features/json/components/result/cards-view';
import { NoMatches } from '@/features/json/components/result/states';
import type { DownloadFormat } from '@/features/json/download/formats';
import type { IncomingSettings } from '@/features/library/file-handoff';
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
import { pdfToMarkdown } from './pdf-markdown';
import { convertOffice } from './pdf-office';
import { processPdfPages } from './pdf-page-operations';
import { PdfReaderPage } from './pdf-reader-page';
import { PdfPreview } from './pdf-preview';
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

const office = [
    'word-to-pdf',
    'powerpoint-to-pdf',
    'html-to-pdf',
    'excel-to-pdf',
    'word-to-markdown',
];
const toMarkdown = ['to-markdown', 'word-to-markdown'];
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
    const [stamp, setStamp] = useState<File>();
    const stampInput = useRef<HTMLInputElement>(null);
    const active = useRef<AbortController>(null);
    useEffect(() => () => active.current?.abort(), []);
    function invalidate() {
        active.current?.abort();
        setWorking(false);
        setResult(undefined);
        setQuery('');
        setError('');
    }
    function pick(incoming: File[], settings?: IncomingSettings) {
        if (!incoming.length) return;
        if (settings) setValues((old) => ({ ...old, ...settings }));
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
        // Reports read the file without changing it: show them as soon as it is chosen.
        if (INSPECT_PDF.includes(slug)) void run(next);
    }
    async function run(list = files) {
        const work = new AbortController();
        active.current?.abort();
        active.current = work;
        setWorking(true);
        setError('');
        setResult(undefined);
        try {
            const input = sanitizeSettings(slug, values);
            const output = office.includes(slug)
                ? await convertOffice(slug, list[0], source, work.signal, input)
                : slug === 'to-markdown'
                  ? await pdfToMarkdown(list[0], password, work.signal)
                  : INSPECT_PDF.includes(slug) || slug === 'to-html'
                    ? await inspectPdf(slug, list[0], password, work.signal)
                    : await processPdfPages(slug, list, input, password, work.signal, stamp);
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
        (first &&
        (first.type.startsWith('image/') ||
            first.type === 'application/pdf' ||
            /\.pdf$/i.test(first.name))
            ? first
            : undefined);
    const outputFields = pdfVisibleFields(slug, values);
    const needsUpload = files.length < minFiles(slug) && !(slug === 'html-to-pdf' && source.trim());
    const compactSource = !result && !working;
    const actionLabel =
        slug === 'compress'
            ? 'Compress PDF'
            : toMarkdown.includes(slug)
              ? 'Convert to Markdown'
              : INSPECT_PDF.includes(slug)
                ? 'Inspect PDF'
                : slug === 'metadata-info' && values.metadataAction === 'Read'
                  ? 'Read metadata'
                  : office.includes(slug)
                    ? 'Prepare PDF'
                    : 'Process PDF';
    const runButton = (
        <Button
            variant="primary"
            size="sm"
            className="btn-accent"
            disabled={working}
            onClick={() => void run()}
        >
            {actionLabel}
        </Button>
    );
    const sourceFile = files[0];
    const previewSource =
        sourceFile &&
        (sourceFile.type.startsWith('image/') ||
            sourceFile.type === 'application/pdf' ||
            /\.pdf$/i.test(sourceFile.name));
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
            compactSource={compactSource}
            title={result || working ? 'Result' : needsUpload ? 'Source' : 'Review source'}
            settings={
                !needsUpload &&
                (hasPassword(slug) || outputFields.length > 0) && (
                    <div
                        data-guide="pdf-settings"
                        className="flex min-w-0 flex-wrap items-center gap-2"
                    >
                        {hasPassword(slug) && (
                            <SecretBox
                                label="PDF password"
                                className="w-48 max-w-full"
                                value={password}
                                placeholder="PDF password (optional)"
                                onChange={(value) => {
                                    invalidate();
                                    setPassword(value);
                                }}
                            />
                        )}

                        {settings}
                        {slug === 'watermark' && values.kind === 'Image' && (
                            <>
                                <input
                                    ref={stampInput}
                                    type="file"
                                    accept="image/*"
                                    hidden
                                    onChange={(event) => {
                                        const picked = event.target.files?.[0];
                                        event.target.value = '';
                                        if (!picked) return;
                                        invalidate();
                                        setStamp(picked);
                                    }}
                                />
                                <Button
                                    size="sm"
                                    title={stamp?.name}
                                    className="max-w-48"
                                    onClick={() => stampInput.current?.click()}
                                >
                                    <HugeiconsIcon icon={Image01Icon} size={14} />
                                    <span className="truncate">
                                        {stamp ? stamp.name : 'Choose image'}
                                    </span>
                                </Button>
                            </>
                        )}
                    </div>
                )
            }
            actions={
                <>
                    {!needsUpload &&
                        !working &&
                        !(result && INSPECT_PDF.includes(slug)) &&
                        runButton}
                    {report && <CopyChip text={report} what="PDF report" />}
                    {result?.text && <CopyChip text={result.text} what="Markdown" />}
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
                </>
            }
        >
            {error && <ToolError message={error} onRetry={() => void run()} />}
            {working ? (
                <WorkSkeleton kind="files" label="Processing PDF" />
            ) : !result && needsUpload ? (
                files.length > 0 && (
                    <Empty
                        task={task}
                        title={'Add ' + (minFiles(slug) - files.length) + ' more PDF'}
                    >
                        {slug === 'merge'
                            ? 'Merging needs at least two PDFs.'
                            : slug === 'interleave'
                              ? 'Add the second scan to interleave its pages.'
                              : 'Comparing needs two PDFs.'}
                    </Empty>
                )
            ) : (
                <Motion motionKey={String(generation)} className="flex min-h-0 flex-1 flex-col">
                    {!result ? (
                        <>
                            {previewSource && (
                                <PdfPreview
                                    file={sourceFile}
                                    password={password || undefined}
                                    title="Source preview"
                                />
                            )}
                        </>
                    ) : result.empty ? (
                        <NoMatches title={result.summary}>
                            Try a document with the content this tool reads.
                        </NoMatches>
                    ) : (
                        <>
                            <p className="px-4 py-3 text-sm font-medium" role="status">
                                {result.summary}
                            </p>
                            {result.text && (
                                <pre className="min-h-0 flex-1 overflow-auto border-t border-slate-200 p-4 font-mono text-xs whitespace-pre-wrap dark:border-white/10">
                                    {result.text}
                                </pre>
                            )}
                            {result.print && (
                                <iframe
                                    title="Print preview"
                                    sandbox=""
                                    srcDoc={result.print}
                                    className="min-h-80 w-full border-t border-slate-200 bg-white dark:border-white/10"
                                />
                            )}
                            {preview && (
                                <PdfPreview
                                    file={preview}
                                    password={
                                        preview === sourceFile ? password || undefined : undefined
                                    }
                                    title="Result preview"
                                />
                            )}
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

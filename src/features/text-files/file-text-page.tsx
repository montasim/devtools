import { FileDropZone, formatImportLimit } from '@/features/library/file-drop-zone';
import { MAX_BYTES } from '@/features/image/image';
import { PDF_MAX_BYTES } from '@/features/pdf/limits';
import { ImportDialog } from '@/features/json/components/import-dialog';
import { WORKSPACE_DROP_ZONE, FILE_WORKSPACE } from '@/features/security/components/layout';
import { Download04Icon } from '@hugeicons/core-free-icons';
import { useEffect, useMemo, useRef, useState } from 'react';

import { Checkbox } from '@/components/ui/checkbox';
import { useImageUrl } from '@/features/image/image-viewer';
import { DownloadButton } from '@/features/json/components/download-button';
import { PaneImportButton } from '@/features/json/components/editor-panel';
import { CopyChip } from '@/features/json/components/result/cards-view';
import { HtmlPreview } from '@/features/json/components/result/html-preview';
import { NoMatches } from '@/features/json/components/result/states';
import { FileNameDialog } from '@/features/json/download/file-name-dialog';
import { markdownPage } from '@/features/json/engine/markdown';
import type { DownloadFormat } from '@/features/json/download/formats';
import { useDownload } from '@/features/json/download/use-download';
import { useIncomingFile } from '@/features/library/file-handoff';
import { ToolError } from '@/features/security/components/security-results';
import { BarSelect, Motion, Panel } from '@/features/security/components/security-ui';
import { WorkSkeleton } from '@/features/security/components/skeletons';

import { Button } from '@/components/ui/button';
import {
    LicenseWarning,
    ModelNote,
    ModelProgress,
    useModelAction,
} from '@/features/ai/model-download';

import {
    extractPdfTextPages,
    imageArt,
    readArtImage,
    readScannedPages,
    type ArtImage,
    type ArtMode,
} from './file-text';

const MODES = [
    { value: 'ascii', label: 'Plain ASCII' },
    { value: 'blocks', label: 'Unicode blocks' },
    { value: 'color', label: 'Colored HTML' },
] as const;
const COLUMNS = [32, 48, 64, 80, 120, 160].map((width) => ({
    value: String(width),
    label: width + ' columns',
}));
type Source =
    | { name: string; status: 'busy' }
    | { name: string; status: 'error'; message: string }
    | {
          name: string;
          status: 'done';
          value: string | ArtImage;
          image?: File;
          /** A PDF's text by page ('' for a page without a text layer) and the file, for OCR. */
          pages?: string[];
          file?: File;
      };

const joined = (pages: string[]) => pages.filter(Boolean).join('\n\n');

export default function FileTextPage({ task }: { task: 'pdf-to-text' | 'image-to-ascii' }) {
    const pdf = task === 'pdf-to-text';
    const [importOpen, setImportOpen] = useState(false);
    const revision = useRef(0);
    const [source, setSource] = useState<Source>();
    const preview = useImageUrl(source?.status === 'done' ? source.image : undefined);
    const [mode, setMode] = useState<ArtMode>('ascii');
    const [columns, setColumns] = useState('80');
    const [invert, setInvert] = useState(false);
    const download = useDownload();
    const reader = useModelAction('ocria', 'Read scanned pages');
    const [scan, setScan] = useState<{ done: number; total: number } | { error: string }>();
    useEffect(
        () => () => {
            revision.current++;
        },
        [],
    );

    const open = async (file: File) => {
        const id = ++revision.current;
        setSource({ status: 'busy', name: file.name });
        setScan(undefined);
        try {
            if (pdf) {
                const pages = await extractPdfTextPages(file);
                if (revision.current === id)
                    setSource({
                        status: 'done',
                        name: file.name,
                        value: joined(pages),
                        pages,
                        file,
                    });
                return;
            }
            const value = await readArtImage(file);
            if (revision.current === id)
                setSource({ status: 'done', name: file.name, value, image: file });
        } catch (cause) {
            if (revision.current === id)
                setSource({
                    status: 'error',
                    name: file.name,
                    message: cause instanceof Error ? cause.message : 'Could not read the file.',
                });
        }
    };
    useIncomingFile(task, (file) => void open(file));
    const pages = source?.status === 'done' ? source.pages : undefined;
    const scanned = pages?.filter((p) => !p).length ?? 0;
    const reading = scan && 'done' in scan;
    const readScans = async () => {
        if (source?.status !== 'done' || !source.pages || !source.file) return;
        const id = revision.current;
        const stop = new AbortController();
        const stale = () => revision.current !== id;
        setScan({ done: 0, total: scanned });
        try {
            const pages = await readScannedPages(
                source.file,
                source.pages,
                (done, total) => !stale() && setScan({ done, total }),
                stop.signal,
            );
            if (stale()) return;
            setScan(undefined);
            setSource({ ...source, value: joined(pages), pages });
        } catch (cause) {
            if (!stale())
                setScan({
                    error: cause instanceof Error ? cause.message : 'Could not read the pages.',
                });
        }
    };
    const scanAction = pdf && scanned > 0 && (
        <div className="grid gap-2 px-4 pt-3">
            <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="text-slate-600 dark:text-slate-300">
                    {scanned === pages?.length
                        ? 'This PDF is scanned: its pages are images of text.'
                        : `${scanned} of ${pages?.length} pages ${scanned === 1 ? 'is a scan' : 'are scans'} without text.`}
                </span>
                <Button
                    variant="primary"
                    size="sm"
                    disabled={!!reading || reader.unsupported}
                    onClick={() => void readScans()}
                >
                    {reader.label}
                </Button>
            </div>
            <ModelProgress id="ocria" name="document reader" />
            {!reading && <ModelNote id="ocria" />}
            <LicenseWarning id="ocria" />
            {scan && 'error' in scan && <ToolError message={scan.error} />}
        </div>
    );
    const result = useMemo(() => {
        if (source?.status !== 'done') return null;
        return typeof source.value === 'string'
            ? { text: source.value, html: '' }
            : imageArt(source.value, Number(columns), mode, invert);
    }, [source, columns, mode, invert]);
    const base = source?.name.replace(/\.[^.]+$/, '') || 'result';
    const formats: DownloadFormat[] = result?.text
        ? [
              ...(result.html
                  ? [
                        {
                            id: 'html',
                            group: 'Documents' as const,
                            label: 'HTML file',
                            hint: 'Colored text art',
                            icon: Download04Icon,
                            file: base + '.html',
                            isDefault: true,
                            build: async () => ({
                                data: markdownPage(result.html, { title: base }),
                                mime: 'text/html',
                            }),
                        },
                    ]
                  : []),
              {
                  id: 'txt',
                  group: 'Data',
                  label: 'Text file',
                  hint: 'Plain text',
                  icon: Download04Icon,
                  file: base + '.txt',
                  isDefault: !result.html,
                  build: async () => ({ data: result.text, mime: 'text/plain' }),
              },
          ]
        : [];
    const noun = pdf ? 'PDF' : 'image';
    return (
        <div
            data-enter-group
            className={FILE_WORKSPACE}
            onDragOver={(event) => {
                if (event.dataTransfer.types.includes('Files')) event.preventDefault();
            }}
            onDrop={(event) => {
                const file = event.dataTransfer.files[0];
                if (!file) return;
                event.preventDefault();
                void open(file);
            }}
        >
            <ImportDialog
                open={importOpen}
                onOpenChange={setImportOpen}
                stayInTool
                title={'Import ' + noun}
                into="this workspace"
                accept={pdf ? '.pdf,application/pdf' : 'image/*'}
                maxBytes={pdf ? PDF_MAX_BYTES : MAX_BYTES}
                onFiles={([file]) => {
                    void open(file);
                }}
            />
            <Panel
                fill
                title={pdf ? 'Extracted text' : 'Text art'}
                settings={
                    source &&
                    !pdf && (
                        <>
                            <BarSelect
                                label="Art style"
                                value={mode}
                                onChange={setMode}
                                options={MODES}
                                hideLabel
                            />
                            <BarSelect
                                label="Columns"
                                value={columns}
                                onChange={setColumns}
                                options={COLUMNS}
                                hideLabel
                            />
                            <label className="flex items-center gap-1.5 text-xs">
                                <Checkbox
                                    checked={invert}
                                    onCheckedChange={(value) => setInvert(value === true)}
                                />
                                Invert
                            </label>
                        </>
                    )
                }
                actions={
                    <div className="flex items-center gap-2">
                        <PaneImportButton onClick={() => setImportOpen(true)} />
                        {result?.text && (
                            <CopyChip
                                text={result.html || result.text}
                                what={result.html ? 'colored HTML' : 'text'}
                            />
                        )}
                        <DownloadButton
                            formats={formats}
                            disabled={!formats.length}
                            onPick={download.start}
                        />
                    </div>
                }
            >
                {source ? (
                    <figure
                        className={
                            pdf
                                ? 'm-4 overflow-hidden rounded-lg border border-slate-200 dark:border-white/10'
                                : 'flex min-w-0 items-center gap-3 px-4 py-3'
                        }
                    >
                        {preview && (
                            <img
                                src={preview}
                                alt=""
                                className="size-12 shrink-0 rounded-md border border-slate-200 object-contain dark:border-white/10"
                            />
                        )}
                        <figcaption
                            className={
                                pdf ? 'px-3 py-2 text-sm break-all' : 'min-w-0 break-all text-sm'
                            }
                        >
                            {source.name}
                        </figcaption>
                    </figure>
                ) : (
                    <div className="flex min-h-64 flex-1 items-center">
                        <FileDropZone
                            className={WORKSPACE_DROP_ZONE}
                            accept={pdf ? '.pdf,application/pdf' : 'image/*'}
                            onChooseFiles={([file]) => void open(file)}
                            prompt={pdf ? 'Drop a PDF here' : 'Drop an image here'}
                            hint={`Up to ${formatImportLimit(pdf ? PDF_MAX_BYTES : MAX_BYTES)}`}
                        />
                    </div>
                )}
                {source && (
                    <Motion
                        motionKey={
                            source?.status + '|' + base + '|' + columns + '|' + mode + '|' + invert
                        }
                        className="flex min-h-0 flex-1 flex-col"
                    >
                        {source?.status === 'done' && scanAction}
                        {reading && !reader.downloading ? (
                            <WorkSkeleton
                                kind="report"
                                label={`Reading page ${scan.done + 1} of ${scan.total}`}
                                done={scan.done / scan.total}
                            />
                        ) : reading ? null : source?.status === 'busy' ? (
                            <WorkSkeleton kind="report" label={'Reading the ' + noun} />
                        ) : source?.status === 'error' ? (
                            <div className="p-4">
                                <ToolError message={source.message} />
                            </div>
                        ) : result?.html ? (
                            <HtmlPreview html={result.html} />
                        ) : result?.text ? (
                            <pre
                                className={
                                    'overflow-auto p-4 font-mono text-sm ' +
                                    (pdf ? 'whitespace-pre-wrap break-words' : 'leading-none')
                                }
                            >
                                {result.text}
                            </pre>
                        ) : result ? (
                            !scanned && (
                                <NoMatches title="No text found">
                                    The text reader found no English text on these pages.
                                </NoMatches>
                            )
                        ) : null}
                    </Motion>
                )}
            </Panel>
            <FileNameDialog
                request={download.pending}
                onCancel={download.cancel}
                onConfirm={download.confirm}
            />
        </div>
    );
}

import { ImportDialog } from '@/features/json/components/import-dialog';
import { degrees, PDFDocument } from 'pdf-lib';
import { useEffect, useRef, useState, type PointerEvent } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { canvasAt, encodeCanvas } from '@/features/image/browser-canvas';
import { useImageUrl } from '@/features/image/image-viewer';
import { downloadFile } from '@/features/security/components/local-file-page';
import { RegionPicker } from '@/features/security/components/region-picker';
import { ToolError } from '@/features/security/components/security-results';
import {
    Bar,
    BarSelect,
    Motion,
    SecretBox,
    SplitDownload,
} from '@/features/security/components/security-ui';
import { WorkSkeleton } from '@/features/security/components/skeletons';
import { regionBetween, type Region } from '@/features/security/file-redaction';
import { NumberField } from '@/features/utilities/components/kit';
import { useFullScreen } from '@/hooks/use-full-screen';

import { PDF_MAX_BYTES, PDF_MAX_PAGES } from './limits';
import {
    exportEditor,
    formInputs,
    moveMarks,
    type EditorDocument,
    type EditorField,
    type EditorPage,
    type PdfMark,
    type PdfMarkKind,
} from './pdf-editor-engine';
import { turns, visibleSize, visualPoint } from './pdf-layout';
import { copySelected } from './pdf-page-operations';
import { openPdf, renderPdfPage } from './pdf-render';
import { PdfWorkspace } from './pdf-source-panel';
import { archiveFiles, openEditable, pdfFile } from './pdf-workflow-io';
import { pdfWorkflowSlug, type PdfWorkflowTask } from './pdf-workflows';

const signatureArea: Region = { x: 0.2, y: 0.62, width: 0.45, height: 0.12 };
const basicKinds: PdfMarkKind[] = [
    'Text',
    'Image',
    'Signature',
    'Highlight',
    'Underline',
    'Rectangle',
    'Comment',
    'Pen',
    'Watermark',
    'Redact',
];
const annotateKinds: PdfMarkKind[] = ['Highlight', 'Underline', 'Comment', 'Pen', 'Rectangle'];
const keyOf = (page: EditorPage | undefined) => (page ? JSON.stringify(page) : '');
const between = (path: { x: number; y: number }[]) =>
    regionBetween(
        Math.min(...path.map((point) => point.x)),
        Math.min(...path.map((point) => point.y)),
        Math.max(...path.map((point) => point.x)),
        Math.max(...path.map((point) => point.y)),
    );

function SignaturePad({ onSave }: { onSave: (file: File) => void }) {
    const element = useRef<HTMLCanvasElement>(null);
    const last = useRef<{ x: number; y: number } | null>(null);
    const [drawn, setDrawn] = useState(false);
    const point = (event: PointerEvent<HTMLCanvasElement>) => {
        const box = event.currentTarget.getBoundingClientRect();
        return {
            x: ((event.clientX - box.left) * 480) / box.width,
            y: ((event.clientY - box.top) * 136) / box.height,
        };
    };
    return (
        <div className="grid gap-2 p-4">
            <canvas
                ref={element}
                width={480}
                height={136}
                aria-label="Draw a signature"
                className="w-full max-w-sm touch-none rounded border border-slate-200 bg-white"
                onPointerDown={(event) => {
                    event.currentTarget.setPointerCapture(event.pointerId);
                    last.current = point(event);
                }}
                onPointerMove={(event) => {
                    if (!last.current) return;
                    const next = point(event),
                        ctx = element.current?.getContext('2d');
                    if (!ctx) return;
                    ctx.strokeStyle = '#172033';
                    ctx.lineWidth = 3;
                    ctx.lineCap = 'round';
                    ctx.beginPath();
                    ctx.moveTo(last.current.x, last.current.y);
                    ctx.lineTo(next.x, next.y);
                    ctx.stroke();
                    last.current = next;
                    setDrawn(true);
                }}
                onPointerUp={() => {
                    last.current = null;
                }}
                onPointerCancel={() => {
                    last.current = null;
                }}
            />
            <div className="flex flex-wrap gap-2">
                <Button
                    variant="outline"
                    size="sm"
                    disabled={!drawn}
                    onClick={() => {
                        element.current?.getContext('2d')?.clearRect(0, 0, 480, 136);
                        setDrawn(false);
                    }}
                >
                    Clear signature
                </Button>
                <Button
                    variant="outline"
                    size="sm"
                    disabled={!drawn}
                    onClick={() =>
                        element.current?.toBlob((blob) => {
                            if (blob)
                                onSave(new File([blob], 'signature.png', { type: 'image/png' }));
                        }, 'image/png')
                    }
                >
                    Use drawing
                </Button>
            </div>
        </div>
    );
}

function Freehand({
    url,
    onMark,
}: {
    url: string;
    onMark: (path: { x: number; y: number }[]) => void;
}) {
    const last = useRef<{ x: number; y: number }[]>([]);
    const [path, setPath] = useState<{ x: number; y: number }[]>([]);
    function point(event: PointerEvent<HTMLDivElement>) {
        const box = event.currentTarget.getBoundingClientRect();
        return {
            x: Math.max(0, Math.min(1, (event.clientX - box.left) / box.width)),
            y: Math.max(0, Math.min(1, (event.clientY - box.top) / box.height)),
        };
    }
    return (
        <div
            className="relative max-w-full touch-none select-none"
            onPointerDown={(event) => {
                event.currentTarget.setPointerCapture(event.pointerId);
                last.current = [point(event)];
            }}
            onPointerMove={(event) => {
                if (last.current.length && last.current.length < 1500) {
                    last.current = [...last.current, point(event)];
                    setPath(last.current);
                }
            }}
            onPointerUp={() => {
                if (last.current.length > 1) onMark(last.current);
                last.current = [];
                setPath([]);
            }}
            onPointerCancel={() => {
                last.current = [];
                setPath([]);
            }}
        >
            <img
                src={url}
                alt="PDF page for drawing"
                draggable={false}
                className="block max-h-[62vh] max-w-full object-contain"
            />
            <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="pointer-events-none absolute inset-0 size-full"
                aria-hidden="true"
            >
                <polyline
                    points={path.map(({ x, y }) => x * 100 + ',' + y * 100).join(' ')}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth=".45"
                />
            </svg>
        </div>
    );
}

export function PdfEditorPage({ task }: { task: PdfWorkflowTask }) {
    const slug = pdfWorkflowSlug(task);
    const arrange = slug === 'editor' || slug === 'studio';
    const [files, setFiles] = useState<File[]>([]);
    const [password, setPassword] = useState('');
    const [sources, setSources] = useState<EditorDocument[]>([]);
    const [pages, setPages] = useState<EditorPage[]>([]);
    const [picked, setPicked] = useState<string>();
    const [marks, setMarks] = useState<Record<string, PdfMark[]>>({});
    const [fields, setFields] = useState<EditorField[]>([]);
    const [filled, setFilled] = useState<Record<string, string>>({});
    const [kind, setKind] = useState<PdfMarkKind>(
        slug === 'sign' ? 'Signature' : slug === 'annotator' ? 'Highlight' : 'Text',
    );
    const [text, setText] = useState('');
    const [color, setColor] = useState(slug === 'annotator' ? '#facc15' : '#172033');
    const [asset, setAsset] = useState<File>();
    const [area, setArea] = useState(signatureArea);
    const [cropping, setCropping] = useState(false);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState('');
    const [output, setOutput] = useState<File>();
    const [preview, setPreview] = useState<{ key: string; file?: File; error?: string }>();
    const request = useRef<AbortController>(null);
    const [importOverlay, setImportOverlay] = useState(false);
    const page = pages.find((item) => item.id === picked) ?? pages[0];
    const key = keyOf(page) + (output?.type === 'application/pdf' ? ':prepared' : '');
    const source = page ? sources[page.document] : undefined;
    const rendered = preview?.key === key ? preview : undefined;
    const url = useImageUrl(rendered?.file);
    const available =
        slug === 'sign'
            ? (['Signature'] as PdfMarkKind[])
            : slug === 'annotator'
              ? annotateKinds
              : basicKinds;
    useEffect(() => () => request.current?.abort(), []);
    useEffect(() => {
        if (!page || !source) return;
        let active = true;
        void (async () => {
            const prepared = output?.type === 'application/pdf' ? output : undefined;
            if (prepared) {
                const reader = await openPdf(new Uint8Array(await prepared.arrayBuffer()));
                try {
                    const image = await renderPdfPage(
                        reader,
                        Math.max(
                            0,
                            pages.findIndex((item) => item.id === page.id),
                        ),
                        'png',
                        100,
                        1300,
                    );
                    if (active)
                        setPreview({
                            key,
                            file: new File([image], 'page.png', { type: 'image/png' }),
                        });
                } finally {
                    await reader.loadingTask.destroy();
                }
                return;
            }
            const original = await PDFDocument.load(source.bytes, { updateMetadata: false });
            const doc = await copySelected([original], [{ document: 0, index: page.index }]);
            const single = doc.getPage(0);
            single.setRotation(degrees((turns(single) + page.turn) % 360));
            if (page.crop) {
                const { width, height } = visibleSize(single),
                    box = page.crop;
                const a = visualPoint(single, box.x * width, (1 - box.y) * height),
                    b = visualPoint(
                        single,
                        (box.x + box.width) * width,
                        (1 - box.y - box.height) * height,
                    );
                single.setCropBox(
                    Math.min(a.x, b.x),
                    Math.min(a.y, b.y),
                    Math.abs(a.x - b.x),
                    Math.abs(a.y - b.y),
                );
            }
            const reader = await openPdf(await doc.save());
            try {
                if (!active) return;
                const image = await renderPdfPage(reader, 0, 'png', 100, 1300);
                if (active)
                    setPreview({ key, file: new File([image], 'page.png', { type: 'image/png' }) });
            } finally {
                await reader.loadingTask.destroy();
            }
        })().catch((cause: Error) => {
            if (active) setPreview({ key, error: cause.message });
        });
        return () => {
            active = false;
        };
    }, [page, source, key, output, pages]);

    function run(label: string, action: (signal: AbortSignal) => Promise<void>) {
        const controller = new AbortController();
        request.current?.abort();
        request.current = controller;
        setBusy(label);
        setError('');
        void action(controller.signal)
            .catch((cause: Error) => {
                if (!controller.signal.aborted) setError(cause.message);
            })
            .finally(() => {
                if (!controller.signal.aborted) setBusy('');
            });
    }
    function reset() {
        request.current?.abort();
        setBusy('');
        setError('');
        setSources([]);
        setPages([]);
        setMarks({});
        setFields([]);
        setFilled({});
        setOutput(undefined);
        setPicked(undefined);
    }
    function pick(incoming: File[]) {
        if (!incoming.length) return;
        const next = arrange ? [...files, ...incoming] : incoming.slice(0, 1);
        if (next.reduce((sum, file) => sum + file.size, 0) > PDF_MAX_BYTES) {
            setError('Choose files totaling 100 MB or less.');
            return;
        }
        if (sources.length && arrange) {
            setFiles(next);
            load(incoming, true);
            return;
        }
        reset();
        setFiles(next);
    }
    function load(input: File[], append = false) {
        run('Opening PDF pages', async (signal) => {
            const docs = [];
            const nextPages = [];
            let formFields: EditorField[] = [];
            for (const [i, file] of input.entries()) {
                signal.throwIfAborted();
                const doc = await openEditable(file, password);
                if (i === 0 && !append) formFields = formInputs(doc.getForm());
                const bytes = await doc.save();
                docs.push({ file, bytes });
                for (const index of doc.getPageIndices())
                    nextPages.push({
                        id: crypto.randomUUID(),
                        document: i + (append ? sources.length : 0),
                        index,
                        turn: 0,
                    });
                if (nextPages.length + (append ? pages.length : 0) > PDF_MAX_PAGES)
                    throw new Error('Edit up to 250 pages at a time.');
            }
            if (signal.aborted) return;
            setSources(append ? [...sources, ...docs] : docs);
            setPages(append ? [...pages, ...nextPages] : nextPages);
            if (!append) {
                setFields(formFields);
                setMarks({});
                setFilled({});
            }
            setPicked(nextPages[0]?.id);
            setOutput(undefined);
        });
    }
    function selectPage(id: string) {
        setPicked(id);
        setCropping(false);
    }
    function changeMark(region: Region, path?: { x: number; y: number }[]) {
        if (!page) return;
        if (cropping) {
            const base = page.crop ?? { x: 0, y: 0, width: 1, height: 1 };
            const crop = {
                x: base.x + region.x * base.width,
                y: base.y + region.y * base.height,
                width: region.width * base.width,
                height: region.height * base.height,
            };
            setPages((all) =>
                all.map((entry) => (entry.id === page.id ? { ...entry, crop } : entry)),
            );
            setCropping(false);
            setMarks((all) => ({
                ...all,
                [page.id]: moveMarks(all[page.id] ?? [], undefined, region),
            }));
            setOutput(undefined);
            return;
        }
        if ((kind === 'Image' || (kind === 'Signature' && !text.trim())) && !asset) {
            setError('Choose an image or type or draw a signature first.');
            return;
        }
        if (['Text', 'Comment', 'Watermark'].includes(kind) && !text.trim()) {
            setError('Enter text before placing this mark.');
            return;
        }
        if (!/^#[a-f\d]{6}$/i.test(color)) {
            setError('Enter a six-digit hexadecimal color.');
            return;
        }
        setMarks((all) => ({
            ...all,
            [page.id]: [...(all[page.id] ?? []), { kind, region, text, asset, path, color }],
        }));
        setError('');
        setOutput(undefined);
    }
    function exportFile(split = false) {
        run('Preparing PDF download', async (signal) => {
            const loaded = await exportEditor(sources, pages, marks, filled, signal, split);
            const file =
                loaded.length > 1 ? await archiveFiles(loaded, 'edited-pdf-pages') : loaded[0];
            if (!signal.aborted) setOutput(file);
        });
    }
    function blank() {
        run('Inserting blank page', async (signal) => {
            if (pages.length >= PDF_MAX_PAGES) throw new Error('Edit up to 250 pages.');
            const doc = await PDFDocument.create();
            doc.addPage(page ? undefined : [595.28, 841.89]);
            const bytes = await doc.save();
            if (signal.aborted) return;
            const id = crypto.randomUUID();
            setSources([...sources, { file: pdfFile(bytes, 'blank-page'), bytes }]);
            const next = pages.slice();
            next.splice(Math.max(0, pages.findIndex((entry) => entry.id === page?.id) + 1), 0, {
                id,
                document: sources.length,
                index: 0,
                turn: 0,
            });
            setPages(next);
            setPicked(id);
            setOutput(undefined);
        });
    }
    const pageMarks = page ? (marks[page.id] ?? []) : [];
    const needsText = ['Text', 'Signature', 'Comment', 'Watermark'].includes(kind);
    const { full, toggle: toggleFull } = useFullScreen();
    return (
        <PdfWorkspace
            task={task}
            files={files}
            pick={pick}
            remove={(i) => {
                reset();
                setFiles(files.filter((_, index) => index !== i));
            }}

            title="Page editor"
            compactSource={!page && !busy}
            fullScreen={full}

            settings={
                files.length > 0 &&
                !full && (
                    <div data-guide="pdf-settings" className="max-w-full">
                        <SecretBox
                            label="PDF password"
                            className="w-48 max-w-full"
                            value={password}
                            placeholder="PDF password (optional)"
                            onChange={setPassword}
                        />
                    </div>
                )
            }
            actions={
                <>
                    {!page && files.length > 0 && !busy && (
                        <Button
                            variant="primary"
                            size="sm"
                            className="btn-accent"
                            onClick={() => load(files)}
                        >
                            Open PDF
                        </Button>
                    )}
                    {page && (
                        <Button variant="outline" size="sm" onClick={toggleFull}>
                            {full ? 'Exit full screen' : 'Full screen'}
                        </Button>
                    )}
                    {output && <SplitDownload formats={[downloadFile(output)]} />}
                    {pages.length > 0 && (
                        <Button
                            size="sm"
                            variant="primary"
                            className="btn-accent"
                            disabled={!pages.length || Boolean(busy)}
                            onClick={() => exportFile()}
                        >
                            Prepare PDF
                        </Button>
                    )}
                </>
            }
            options={
                <>
                    {!!pages.length && (
                        <>
                            <ul className="sec-cascade max-h-52 overflow-y-auto divide-y divide-slate-100 dark:divide-white/10">
                                {pages.map((entry, index) => (
                                    <li
                                        key={entry.id}
                                        className="flex flex-wrap items-center gap-2 px-4 py-2 text-xs"
                                    >
                                        <Button
                                            size="sm"
                                            variant={entry.id === page?.id ? 'outline' : 'ghost'}
                                            onClick={() => selectPage(entry.id)}
                                        >
                                            Page {index + 1}
                                        </Button>
                                        <span
                                            className="min-w-0 flex-1 truncate"
                                            title={sources[entry.document].file.name}
                                        >
                                            {sources[entry.document].file.name}
                                        </span>
                                        {arrange && (
                                            <>
                                                {[-1, 1].map((offset) => (
                                                    <Button
                                                        key={offset}
                                                        variant="outline"
                                                        size="sm"
                                                        disabled={!pages[index + offset]}
                                                        aria-label={
                                                            'Move page ' +
                                                            (index + 1) +
                                                            (offset < 0 ? ' up' : ' down')
                                                        }
                                                        onClick={() => {
                                                            const next = pages.slice();
                                                            [next[index], next[index + offset]] = [
                                                                next[index + offset],
                                                                next[index],
                                                            ];
                                                            setPages(next);
                                                            setOutput(undefined);
                                                        }}
                                                    >
                                                        {offset < 0 ? '↑' : '↓'}
                                                    </Button>
                                                ))}
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    aria-label={'Rotate page ' + (index + 1)}
                                                    onClick={() => {
                                                        setPages(
                                                            pages.map((p) =>
                                                                p.id === entry.id
                                                                    ? {
                                                                          ...p,
                                                                          turn: (p.turn + 90) % 360,
                                                                          crop: p.crop
                                                                              ? {
                                                                                    x:
                                                                                        1 -
                                                                                        p.crop.y -
                                                                                        p.crop
                                                                                            .height,
                                                                                    y: p.crop.x,
                                                                                    width: p.crop
                                                                                        .height,
                                                                                    height: p.crop
                                                                                        .width,
                                                                                }
                                                                              : undefined,
                                                                      }
                                                                    : p,
                                                            ),
                                                        );
                                                        setMarks((all) => ({
                                                            ...all,
                                                            [entry.id]: moveMarks(
                                                                all[entry.id] ?? [],
                                                                90,
                                                            ),
                                                        }));
                                                        setOutput(undefined);
                                                    }}
                                                >
                                                    Rotate
                                                </Button>
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    aria-label={'Delete page ' + (index + 1)}
                                                    onClick={() => {
                                                        setPages(
                                                            pages.filter((p) => p.id !== entry.id),
                                                        );
                                                        setOutput(undefined);
                                                    }}
                                                >
                                                    Remove
                                                </Button>
                                            </>
                                        )}
                                    </li>
                                ))}
                            </ul>
                            {arrange && (
                                <Bar>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={blank}
                                        disabled={Boolean(busy)}
                                    >
                                        Insert blank page
                                    </Button>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        aria-pressed={cropping}
                                        onClick={() => setCropping(!cropping)}
                                    >
                                        {cropping ? 'Cancel crop' : 'Crop selected page'}
                                    </Button>
                                </Bar>
                            )}
                            {arrange && fields.length > 0 && (
                                <details className="border-t border-slate-100 px-4 py-3 dark:border-white/10">
                                    <summary className="cursor-pointer text-sm font-medium">
                                        Fill form fields
                                    </summary>
                                    <div className="mt-3 grid gap-2">
                                        {fields.map((field) => {
                                            const value = filled[field.name] ?? field.value;
                                            const update = (v: string) => {
                                                setFilled((all) => ({ ...all, [field.name]: v }));
                                                setOutput(undefined);
                                            };
                                            return (
                                                <div key={field.name}>
                                                    {field.kind === 'checkbox' ? (
                                                        <label className="flex items-center gap-2 text-sm">
                                                            <Checkbox
                                                                checked={value === 'true'}
                                                                onCheckedChange={(v) =>
                                                                    update(String(v))
                                                                }
                                                            />
                                                            {field.name}
                                                        </label>
                                                    ) : field.kind === 'select' ? (
                                                        <BarSelect
                                                            label={field.name}
                                                            options={[
                                                                ...new Set([
                                                                    '',
                                                                    ...(field.choices ?? []),
                                                                ]),
                                                            ].map((item) => ({
                                                                value: item || '__empty',
                                                                label: item || 'None',
                                                            }))}
                                                            value={value || '__empty'}
                                                            onChange={(v) =>
                                                                update(v === '__empty' ? '' : v)
                                                            }
                                                        />
                                                    ) : (
                                                        <label className="grid gap-1 text-xs">
                                                            {field.name}
                                                            <Input
                                                                value={value}
                                                                onChange={(event) =>
                                                                    update(event.target.value)
                                                                }
                                                            />
                                                        </label>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                </details>
                            )}
                        </>
                    )}
                    {error && <ToolError message={error} />}
                    {busy && <WorkSkeleton kind="files" label={busy} />}
                </>
            }
        >
            {page && (
                <>
                    <Bar>
                        <BarSelect
                            label="Mark"
                            value={kind}
                            options={available.map((value) => ({ value, label: value }))}
                            onChange={(value) => {
                                setKind(value);
                                setAsset(undefined);
                                if (value === 'Highlight') setColor('#facc15');
                            }}
                        />
                        {needsText && (
                            <Input
                                aria-label={kind === 'Signature' ? 'Type signature' : 'Mark text'}
                                placeholder={
                                    kind === 'Signature' ? 'Type signature' : 'Enter mark text'
                                }
                                value={text}
                                maxLength={500}
                                onChange={(event) => setText(event.target.value)}
                            />
                        )}
                        <label className="flex items-center gap-2 text-xs">
                            Mark color{' '}
                            <input
                                type="color"
                                value={color}
                                onChange={(event) => setColor(event.target.value)}
                            />
                        </label>
                        {kind === 'Image' && (
                            <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setImportOverlay(true)}
                            >
                                Choose image
                            </Button>
                        )}
                        {arrange && (
                            <Button
                                size="sm"
                                variant="outline"
                                disabled={Boolean(busy)}
                                onClick={() => exportFile(true)}
                            >
                                Split edited pages
                            </Button>
                        )}
                    </Bar>
                    <ImportDialog
                        open={importOverlay}
                        onOpenChange={setImportOverlay}
                        stayInTool
                        title="Import overlay image"
                        into="the PDF editor"
                        accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
                        maxBytes={20 * 1024 * 1024}
                        onFiles={([file]) => {
                            run('Reading overlay', async (signal) => {
                                if (file.size > 20 * 1024 * 1024)
                                    throw new Error('Choose an image below 20 MB.');
                                const bitmap = await createImageBitmap(file);
                                try {
                                    const factor = Math.min(
                                        1,
                                        2200 / Math.max(bitmap.width, bitmap.height),
                                    );
                                    const frame = canvasAt(
                                        Math.round(bitmap.width * factor),
                                        Math.round(bitmap.height * factor),
                                    );
                                    frame.context.drawImage(
                                        bitmap,
                                        0,
                                        0,
                                        frame.canvas.width,
                                        frame.canvas.height,
                                    );
                                    const blob = await encodeCanvas(frame.canvas, 'image/png');
                                    frame.canvas.width = 0;
                                    if (!signal.aborted)
                                        setAsset(
                                            new File([blob], file.name + '.png', {
                                                type: 'image/png',
                                            }),
                                        );
                                } finally {
                                    bitmap.close();
                                }
                            });
                        }}
                    />
                    {kind === 'Signature' && (
                        <SignaturePad
                            onSave={(file) => {
                                setAsset(file);
                                setText('');
                            }}
                        />
                    )}
                    {asset && <p className="px-4 py-2 text-xs">Ready to place · {asset.name}</p>}
                    {kind === 'Redact' && (
                        <p className="px-4 py-2 text-xs">
                            Redaction flattens all pages into images and removes the original text
                            layer.
                        </p>
                    )}
                    <details className="border-b border-slate-100 p-4 dark:border-white/10">
                        <summary className="cursor-pointer text-sm">Placement controls</summary>
                        <div className="mt-2 flex flex-wrap gap-2">
                            {(['x', 'y', 'width', 'height'] as const).map((field) => (
                                <NumberField
                                    key={field}
                                    label={field + ' (%)'}
                                    value={Math.round(area[field] * 100)}
                                    min={0}
                                    max={100}
                                    onChange={(value) =>
                                        setArea({
                                            ...area,
                                            [field]: Math.max(0, Math.min(100, value || 0)) / 100,
                                        })
                                    }
                                />
                            ))}
                            <Button
                                variant="outline"
                                size="sm"
                                disabled={
                                    (!cropping && kind === 'Pen') ||
                                    area.x + area.width > 1 ||
                                    area.y + area.height > 1 ||
                                    !area.width ||
                                    !area.height
                                }
                                onClick={() => changeMark(area)}
                            >
                                Apply area
                            </Button>
                        </div>
                    </details>
                    <Motion motionKey={key} className="min-w-0">
                        {rendered?.error ? (
                            <ToolError message={rendered.error} />
                        ) : url ? (
                            <figure className="grid justify-items-center p-4">
                                {kind === 'Pen' && !cropping ? (
                                    <Freehand
                                        url={url}
                                        onMark={(path) => changeMark(between(path), path)}
                                    />
                                ) : (
                                    <RegionPicker
                                        source={url}
                                        alt="PDF page for placing marks"
                                        outline
                                        regions={
                                            output?.type === 'application/pdf'
                                                ? []
                                                : pageMarks.map((mark) => mark.region)
                                        }
                                        add={changeMark}
                                    />
                                )}
                                <figcaption className="mt-2 text-xs text-slate-500">
                                    {cropping
                                        ? 'Draw the portion of the page to keep.'
                                        : 'Draw an area on the page to place a mark.'}
                                </figcaption>
                            </figure>
                        ) : (
                            <WorkSkeleton kind="image" label="Rendering PDF page" />
                        )}
                    </Motion>
                    {!!pageMarks.length && (
                        <ul className="sec-cascade divide-y divide-slate-100 dark:divide-white/10">
                            {pageMarks.map((mark, index) => (
                                <li
                                    key={index}
                                    className="flex items-center justify-between gap-2 px-4 py-2 text-sm"
                                >
                                    <span className="wrap-anywhere">
                                        {mark.kind}
                                        {mark.text ? ' · ' + mark.text : ''}
                                    </span>
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => {
                                            setMarks({
                                                ...marks,
                                                [page.id]: pageMarks.filter((_, i) => i !== index),
                                            });
                                            setOutput(undefined);
                                        }}
                                    >
                                        Remove
                                    </Button>
                                </li>
                            ))}
                        </ul>
                    )}
                    {output && (
                        <p className="p-4 text-sm text-brand-700 dark:text-brand-300" role="status">
                            Ready to download · {output.name}
                        </p>
                    )}
                </>
            )}
        </PdfWorkspace>
    );
}

import { ImportDialog } from '@/features/json/components/import-dialog';
import { File01Icon } from '@hugeicons/core-free-icons';
import { useEffect, useRef, useState, type ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { PaneImportButton } from '@/features/json/components/editor-panel';
import { CopyChip } from '@/features/json/components/result/cards-view';
import type { DownloadFormat } from '@/features/json/download/formats';
import { FileDropZone, formatImportLimit } from '@/features/library/file-drop-zone';
import { useIncomingFile } from '@/features/library/file-handoff';
import type { PdfPrivacyOptions, PdfPrivacyTask } from '@/features/pdf/pdf-privacy';
import { PRIVACY_TASKS, type PrivacyTask } from '../parity-specs';
import {
    decryptFile,
    encryptFile,
    FILE_HASH_ALGORITHMS,
    hashFile,
    inspectLocalFile,
    LOCAL_FILE_LIMIT,
    type FileHashAlgorithm,
} from '../local-file';
import { Bar, BarSelect, Empty, Motion, Panel, SecretBox, SplitDownload } from './security-ui';
import { ResultValue, ToolError } from './security-results';
import { WorkSkeleton } from './skeletons';
import { RemoveSourceFile, SourceFileName } from './file-source';
import { EVEN_SPLIT, FILE_WORKSPACE, WORKSPACE_DROP_ZONE } from './layout';

export type FileTask =
    PdfPrivacyTask | 'hash-file' | 'inspect-file' | 'aes-file-encrypt' | 'aes-file-decrypt';
const DEFAULT_PDF: PdfPrivacyOptions = {
    currentPassword: '',
    newPassword: '',
    ownerPassword: '',
    copy: true,
    edit: true,
    print: true,
};
const HASH_LABELS = FILE_HASH_ALGORITHMS.map((value) => ({ value, label: value }));
type Result = { rows: { label: string; text: string }[]; file?: File };
type State =
    | { phase: 'idle' | 'busy' }
    | { phase: 'result'; result: Result }
    | { phase: 'error'; error: string };

export function LocalFileInput({
    task,
    accept,
    file,
    onSelect,
    children,
    render,
    compactSource = !render,
}: {
    task: PrivacyTask;
    accept?: string;
    file?: File;
    onSelect: (file?: File) => void;
    children?: ReactNode;
    compactSource?: boolean;
    render?: (importButton: ReactNode, source: ReactNode) => ReactNode;
}) {
    const [importOpen, setImportOpen] = useState(false);
    const fileLimit =
        task === 'inspect-file'
            ? null
            : task === 'aes-file-decrypt'
              ? LOCAL_FILE_LIMIT + 64
              : task === 'image-redact' || task === 'pdf-redact'
                ? 50 * 1024 * 1024
                : LOCAL_FILE_LIMIT;
    useIncomingFile(task, onSelect);
    const importButton = (
        <>
            <PaneImportButton
                guide={render ? 'privacy-file' : undefined}
                onClick={() => setImportOpen(true)}
            />
            {compactSource && file && (
                <RemoveSourceFile name={file.name} onRemove={() => onSelect()} />
            )}
        </>
    );
    const source = (
        <>
            <ImportDialog
                open={importOpen}
                onOpenChange={setImportOpen}
                stayInTool
                title={'Import source file'}
                into={render ? 'this workspace' : 'the source panel'}
                accept={accept}
                maxBytes={fileLimit}
                onFiles={([selected]) => onSelect(selected)}
            />
            <div
                className={
                    render
                        ? file
                            ? 'shrink-0'
                            : 'flex min-h-64 flex-1 flex-col justify-center'
                        : 'flex min-h-full flex-col'
                }
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                    event.preventDefault();
                    if (event.dataTransfer.files[0]) onSelect(event.dataTransfer.files[0]);
                }}
            >
                {file ? (
                    !compactSource && (
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 p-4 dark:border-white/10">
                            <div className="min-w-0">
                                <div className="break-all text-sm font-medium">{file.name}</div>
                                <div className="text-xs text-slate-500">
                                    {file.size.toLocaleString()} bytes
                                </div>
                            </div>
                            <Button variant="ghost" size="sm" onClick={() => onSelect()}>
                                Remove file
                            </Button>
                        </div>
                    )
                ) : (
                    <FileDropZone
                        className={
                            task === 'image-redact' || task.startsWith('pdf-')
                                ? WORKSPACE_DROP_ZONE
                                : 'm-4'
                        }
                        accept={accept}
                        onChooseFiles={([file]) => onSelect(file)}
                        prompt={
                            task === 'image-redact'
                                ? 'Drop an image here'
                                : task.startsWith('pdf-')
                                  ? 'Drop a PDF here'
                                  : 'Drop a file here'
                        }
                        hint={
                            fileLimit === null ? undefined : `Up to ${formatImportLimit(fileLimit)}`
                        }
                    />
                )}
                {!render && children}
            </div>
        </>
    );
    if (render)
        return render(
            importButton,
            <>
                {children}
                {source}
            </>,
        );
    return (
        <Panel
            title={compactSource && file ? <SourceFileName file={file} /> : 'Source file'}
            fill
            guide="privacy-file"
            actions={importButton}
        >
            {source}
        </Panel>
    );
}

export const downloadFile = (file: File): DownloadFormat => ({
    id: file.type,
    label: file.name.includes('.') ? file.name.split('.').at(-1)!.toUpperCase() : 'File',
    isDefault: true,
    group: 'Documents',
    hint: 'Save the processed file',
    file: file.name,
    icon: File01Icon,
    build: async () => ({ data: file, mime: file.type }),
});

function workPdf(
    worker: Worker,
    task: PdfPrivacyTask,
    bytes: ArrayBuffer,
    options: PdfPrivacyOptions,
    signal: AbortSignal,
) {
    return new Promise<ArrayBuffer>((resolve, reject) => {
        signal.addEventListener('abort', () => reject(signal.reason), { once: true });
        worker.onmessage = ({ data }: MessageEvent<{ buffer?: ArrayBuffer; error?: string }>) => {
            if (data.buffer) resolve(data.buffer);
            else reject(new Error(data.error ?? 'The PDF could not be processed.'));
        };
        worker.onerror = () => reject(new Error('The PDF worker could not start.'));
        worker.postMessage({ task, bytes: new Uint8Array(bytes), options }, [bytes]);
    });
}

/** A PDF password task in its worker, as the page and the AI Workspace chat run it. */
export async function runPdfPrivacy(
    task: PdfPrivacyTask,
    file: File,
    options: PdfPrivacyOptions,
    signal: AbortSignal,
    bytes?: ArrayBuffer,
) {
    const worker = new Worker(new URL('../../pdf/pdf-privacy.worker.ts', import.meta.url), {
        type: 'module',
    });
    try {
        const data = await workPdf(
            worker,
            task,
            bytes ?? (await file.arrayBuffer()),
            options,
            signal,
        );
        return new File(
            [data],
            file.name.replace(/\.pdf$/i, '') + '-' + PRIVACY_TASKS[task].slug + '.pdf',
            { type: 'application/pdf' },
        );
    } finally {
        worker.terminate();
    }
}

export default function LocalFilePage({ task }: { task: FileTask }) {
    const pdf = task.startsWith('pdf-');
    const encrypt = task === 'aes-file-encrypt' || task === 'aes-file-decrypt';
    const permission =
        task === 'pdf-protect' || task === 'pdf-restrict' || task === 'pdf-change-password';
    const [file, setFile] = useState<File>();
    const [password, setPassword] = useState('');
    const [options, setOptions] = useState(() =>
        task === 'pdf-restrict'
            ? { ...DEFAULT_PDF, copy: false, edit: false, print: false }
            : DEFAULT_PDF,
    );
    const [algorithm, setAlgorithm] = useState<FileHashAlgorithm>('SHA-256');
    const [expected, setExpected] = useState('');
    const [state, setState] = useState<State>({ phase: 'idle' });
    const revision = useRef(0);
    const runningWork = useRef<AbortController>(null);
    useEffect(
        () => () => {
            revision.current++;
            runningWork.current?.abort();
        },
        [],
    );

    function invalidate() {
        revision.current++;
        runningWork.current?.abort();
        setState({ phase: 'idle' });
    }

    const change = <K extends keyof PdfPrivacyOptions>(key: K, value: PdfPrivacyOptions[K]) => {
        invalidate();
        setOptions((previous) => ({ ...previous, [key]: value }));
    };
    const select = (next?: File) => {
        invalidate();
        const limit = LOCAL_FILE_LIMIT + (task === 'aes-file-decrypt' ? 64 : 0);
        if (next && next.size > limit && task !== 'inspect-file') {
            setFile(undefined);
            setState({ phase: 'error', error: 'Choose a file smaller than 80 MB.' });
            return;
        }
        setFile(next);
    };
    async function run() {
        if (!file || state.phase === 'busy') return;
        const current = ++revision.current;
        setState({ phase: 'busy' });
        runningWork.current?.abort();
        const work = new AbortController();
        runningWork.current = work;
        try {
            let result: Result;
            if (task === 'inspect-file') {
                const info = await inspectLocalFile(file);
                result = {
                    rows: [
                        { label: 'Name', text: file.name },
                        { label: 'File signature', text: info.signature },
                        { label: 'Detected MIME type', text: info.detectedMime || 'Unknown' },
                        { label: 'Reported MIME type', text: file.type || 'Unknown' },
                        { label: 'Size', text: file.size.toLocaleString() + ' bytes' },
                        {
                            label: 'Last modified',
                            text: new Date(file.lastModified).toLocaleString(),
                        },
                        { label: 'First 256 bytes', text: info.hex || 'This file has no bytes.' },
                    ],
                };
            } else {
                const bytes = await file.arrayBuffer();
                if (current !== revision.current) return;
                if (task === 'hash-file') {
                    const hash = await hashFile(bytes, algorithm, expected);
                    result = {
                        rows: [
                            { label: algorithm, text: hash.digest },
                            ...(hash.match === undefined
                                ? []
                                : [
                                      {
                                          label: 'Verification',
                                          text: hash.match
                                              ? 'Digest matches'
                                              : 'Digest does not match',
                                      },
                                  ]),
                        ],
                    };
                } else if (task === 'aes-file-encrypt' || task === 'aes-file-decrypt') {
                    const locking = task === 'aes-file-encrypt';
                    const data = await (locking
                        ? encryptFile(bytes, password)
                        : decryptFile(bytes, password));
                    const name = locking
                        ? file.name + '.enc'
                        : file.name.replace(/\.enc$/i, '') || 'decrypted';
                    result = {
                        file: new File(
                            [data],
                            name === file.name && !locking ? 'decrypted-' + name : name,
                            { type: data.type },
                        ),
                        rows: [
                            {
                                label: 'Status',
                                text: locking
                                    ? 'Encrypted using AES-256-GCM'
                                    : 'Decryption and authentication succeeded',
                            },
                        ],
                    };
                } else {
                    result = {
                        rows: [
                            { label: 'Status', text: 'Your processed PDF is ready to download.' },
                        ],
                        file: await runPdfPrivacy(task, file, options, work.signal, bytes),
                    };
                }
            }
            if (current === revision.current) setState({ phase: 'result', result });
        } catch (error) {
            if (current === revision.current)
                setState({ phase: 'error', error: (error as Error).message });
        } finally {
            if (runningWork.current === work) runningWork.current = null;
        }
    }
    const result = state.phase === 'result' ? state.result : undefined;
    const report =
        result && !result.file
            ? result.rows.map(({ label, text }) => label + '\n' + text).join('\n\n')
            : '';
    const resultFormats = result?.file ? [downloadFile(result.file)] : [];
    if (result && !result.file) {
        const name = task === 'hash-file' ? 'checksum.txt' : 'file-report.txt';
        resultFormats.push(downloadFile(new File([report], name, { type: 'text/plain' })));
    }
    const action = (
        <Button
            size="sm"
            variant="primary"
            className="btn-accent"
            onClick={() => void run()}
            disabled={!file || state.phase === 'busy' || (encrypt && !password)}
        >
            {task === 'hash-file' ? 'Calculate' : task === 'inspect-file' ? 'Inspect' : 'Apply'}
        </Button>
    );
    const renderResult = (importButton?: ReactNode, source?: ReactNode) => (
        <Panel
            title={pdf && file ? <SourceFileName file={file} /> : 'Result'}
            guide="privacy-result"
            settings={
                file && task === 'hash-file' ? (
                    <BarSelect
                        label="Algorithm"
                        value={algorithm}
                        options={HASH_LABELS}
                        onChange={(value) => {
                            invalidate();
                            setAlgorithm(value);
                        }}
                    />
                ) : undefined
            }
            fill
            actions={
                <>
                    {importButton}
                    {(pdf || task === 'hash-file' || task === 'inspect-file') && file && action}
                    {report && <CopyChip text={report} what="report" />}
                    {result && <SplitDownload formats={resultFormats} />}
                </>
            }
        >
            {source}
            {file && task === 'hash-file' && (
                <div
                    data-guide="privacy-options"
                    className="border-b border-slate-200 px-4 py-3 dark:border-white/10"
                >
                    <label className="grid gap-1.5 text-sm">
                        Expected hex digest
                        <Input
                            value={expected}
                            onChange={(event) => {
                                invalidate();
                                setExpected(event.target.value);
                            }}
                        />
                    </label>
                </div>
            )}
            {(!pdf || file || state.phase === 'error') && (
                <Motion
                    motionKey={state.phase + (result?.rows.map(({ text }) => text).join('') ?? '')}
                    className="flex min-h-0 flex-1 flex-col"
                >
                    {state.phase === 'busy' ? (
                        <WorkSkeleton
                            kind={task === 'hash-file' ? 'hash' : 'report'}
                            label="Processing the file"
                        />
                    ) : state.phase === 'error' ? (
                        <div className="p-4">
                            <ToolError message={state.error} onRetry={() => void run()} />
                        </div>
                    ) : result ? (
                        <div className="sec-cascade divide-y divide-slate-200 dark:divide-white/10">
                            {result.rows.map((row) => (
                                <ResultValue key={row.label} card={row} code />
                            ))}
                        </div>
                    ) : pdf ? null : (
                        <Empty
                            task={task}
                            title={file ? 'File ready' : 'The result will appear here'}
                        >
                            {!file
                                ? 'Import a file to get started.'
                                : task === 'inspect-file'
                                  ? 'Select Inspect to see the file type, size, and first bytes.'
                                  : task === 'hash-file'
                                    ? 'Select Calculate to hash the selected file.'
                                    : 'Enter a password and select Apply to process the file.'}
                        </Empty>
                    )}
                </Motion>
            )}
        </Panel>
    );
    return (
        <div className={pdf ? FILE_WORKSPACE : EVEN_SPLIT} data-enter-group>
            <LocalFileInput
                task={task}
                accept={pdf ? '.pdf,application/pdf' : undefined}
                file={file}
                onSelect={select}
                compactSource
                render={pdf ? renderResult : undefined}
            >
                {file && (encrypt || pdf) && (
                    <div data-guide="privacy-options" className="grid gap-3 p-4">
                        {encrypt && (
                            <SecretBox
                                label="Password"
                                placeholder="Password"
                                value={password}
                                onChange={(value) => {
                                    invalidate();
                                    setPassword(value);
                                }}
                            />
                        )}
                        {pdf && (
                            <SecretBox
                                label="Current PDF password"
                                placeholder="Current password, if needed"
                                value={options.currentPassword}
                                onChange={(value) => change('currentPassword', value)}
                            />
                        )}
                        {permission && (
                            <>
                                {task !== 'pdf-restrict' && (
                                    <SecretBox
                                        label="New open password"
                                        placeholder="New open password"
                                        value={options.newPassword}
                                        onChange={(value) => change('newPassword', value)}
                                    />
                                )}
                                <SecretBox
                                    label="Owner password"
                                    placeholder={
                                        task === 'pdf-restrict'
                                            ? 'Owner password'
                                            : 'Owner password (optional)'
                                    }
                                    value={options.ownerPassword}
                                    onChange={(value) => change('ownerPassword', value)}
                                />
                                <fieldset className="flex flex-wrap gap-3">
                                    <legend className="mb-2 text-sm font-medium">Allow</legend>
                                    {(['copy', 'edit', 'print'] as const).map((key) => (
                                        <label
                                            key={key}
                                            className="flex items-center gap-2 text-sm capitalize"
                                        >
                                            <Checkbox
                                                checked={options[key]}
                                                onCheckedChange={(value) =>
                                                    change(key, value === true)
                                                }
                                            />{' '}
                                            {key}
                                        </label>
                                    ))}
                                </fieldset>
                            </>
                        )}
                    </div>
                )}
                {file && encrypt && <Bar actions={action}>{null}</Bar>}
            </LocalFileInput>
            {!pdf && renderResult()}
        </div>
    );
}

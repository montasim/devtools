import { ImportDialog } from '@/features/json/components/import-dialog';
import { Pdf01Icon } from '@hugeicons/core-free-icons';
import type { SiglumCompiler } from '@siglum/engine';
import { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { DownloadButton } from '@/features/json/components/download-button';
import { FileNameDialog } from '@/features/json/download/file-name-dialog';
import { useDownload } from '@/features/json/download/use-download';
import { ToolError } from '@/features/security/components/security-results';
import {
    BarSelect,
    Empty,
    Motion,
    Panel,
    TextPane,
} from '@/features/security/components/security-ui';
import { DOCUMENT_SPLIT } from '@/features/security/components/layout';
import { WorkSkeleton } from '@/features/security/components/skeletons';
import { cleanFileName } from '@/lib/download';
import {
    checkProjectFiles,
    exportLatexProject,
    importLatexProject,
    latexProjects,
    removeLatexProject,
    saveLatexProject,
    PROJECT_LIMIT,
    SOURCE_LIMIT,
    type LatexProject,
} from './latex-projects';

const ENGINES = [
    { value: 'pdflatex', label: 'pdfLaTeX' },
    { value: 'xelatex', label: 'XeLaTeX' },
] as const;
type Engine = (typeof ENGINES)[number]['value'];
type Compilation =
    | { status: 'busy' }
    | { status: 'error'; message: string; log?: string }
    | { status: 'ready'; file: Blob; log?: string };
const COMMANDS = [
    'begin',
    'bibliography',
    'bibliographystyle',
    'caption',
    'cite',
    'documentclass',
    'end',
    'frac',
    'include',
    'includegraphics',
    'input',
    'item',
    'label',
    'left',
    'maketitle',
    'newcommand',
    'paragraph',
    'ref',
    'right',
    'section',
    'sqrt',
    'subsection',
    'tableofcontents',
    'textbf',
    'textit',
    'title',
    'usepackage',
];

function commandAt(editor: HTMLTextAreaElement) {
    const end = editor.selectionStart;
    if (editor.selectionEnd !== end) return null;
    const prefix = /\\([A-Za-z]*)$/.exec(editor.value.slice(Math.max(0, end - 32), end));
    return prefix && { start: end - prefix[1].length, end, prefix: prefix[1] };
}

export default function LatexPage() {
    const [text, setText] = useState('');
    const [engine, setEngine] = useState<Engine>('pdflatex');
    const [files, setFiles] = useState<File[]>([]);
    const [mainFile, setMainFile] = useState('main.tex');
    const [projectId, setProjectId] = useState('');
    const [name, setName] = useState('');
    const [projects, setProjects] = useState<LatexProject[]>([]);
    const [projectBusy, setProjectBusy] = useState(false);
    const [fileError, setFileError] = useState('');
    const [compiled, setCompiled] = useState<Compilation>();
    const [previewUrl, setPreviewUrl] = useState('');
    const [logOpen, setLogOpen] = useState(false);
    const [prefix, setPrefix] = useState<string | null>(null);
    const sourceEditor = useRef<HTMLTextAreaElement>(null);
    const compiler = useRef<SiglumCompiler | undefined>(undefined);
    const active = useRef<AbortController | undefined>(undefined);
    const [importSource, setImportSource] = useState<'archive' | 'main' | 'project'>();
    const download = useDownload();
    const suggestions =
        prefix === null
            ? []
            : COMMANDS.filter((command) => command.startsWith(prefix) && command !== prefix).slice(
                  0,
                  5,
              );
    const complete = (command: string) => {
        const editor = sourceEditor.current;
        const range = editor && commandAt(editor);
        if (!editor || !range) return;
        editor.focus();
        editor.setRangeText(command, range.start, range.end, 'end');
        setText(editor.value);
        setPrefix(null);
    };

    useEffect(
        () => () => {
            active.current?.abort();
            compiler.current?.terminate();
        },
        [],
    );

    useEffect(() => {
        let cancelled = false;
        void latexProjects()
            .then((saved) => {
                if (!cancelled) setProjects(saved);
            })
            .catch(() => {
                if (!cancelled)
                    setFileError('Local project storage is unavailable in this browser.');
            });
        return () => {
            cancelled = true;
        };
    }, []);

    const loadProject = (project?: LatexProject) => {
        setProjectId(project?.id ?? '');
        setName(project?.name ?? '');
        setText(project?.source ?? '');
        setMainFile(project?.mainFile ?? 'main.tex');
        setFiles(project?.files ?? []);
        setEngine(project?.engine ?? 'pdflatex');
        setPrefix(null);
        setCompiled(undefined);
        setFileError('');
    };

    const storeProject = async () => {
        if (!name.trim()) return;
        const project = {
            id: projectId || crypto.randomUUID(),
            name: name.trim(),
            source: text,
            mainFile,
            engine,
            files,
        };
        setProjectBusy(true);
        try {
            if (new TextEncoder().encode(text).length > SOURCE_LIMIT)
                throw new Error('Keep the LaTeX source under 1 MB.');
            await saveLatexProject(project);
            setProjects((all) => [...all.filter(({ id }) => id !== project.id), project]);
            setProjectId(project.id);
            setFileError('');
        } catch (error) {
            setFileError((error as Error).message);
        } finally {
            setProjectBusy(false);
        }
    };

    const eraseProject = async () => {
        if (!projectId || !window.confirm('Delete this saved LaTeX project from this browser?'))
            return;
        setProjectBusy(true);
        try {
            await removeLatexProject(projectId);
            setProjects((all) => all.filter(({ id }) => id !== projectId));
            setProjectId('');
            setFileError('');
        } catch (error) {
            setFileError((error as Error).message);
        } finally {
            setProjectBusy(false);
        }
    };

    const readMain = async (file: File) => {
        if (file.size > SOURCE_LIMIT) {
            setFileError('Choose a LaTeX source file smaller than 1 MB.');
            return;
        }
        try {
            setText(await file.text());
            setFileError('');
        } catch {
            setFileError('The LaTeX source file could not be read.');
        }
    };

    const compile = async () => {
        if (!text.trim() || active.current) return;
        if (new TextEncoder().encode(text).length > SOURCE_LIMIT) {
            setFileError('Keep the LaTeX source under 1 MB.');
            return;
        }
        setFileError('');
        setCompiled({ status: 'busy' });
        setLogOpen(false);
        const job = new AbortController();
        active.current = job;
        const timeout = window.setTimeout(() => {
            if (active.current !== job) return;
            job.abort();
            compiler.current?.terminate();
            compiler.current = undefined;
            active.current = undefined;
            setCompiled({
                status: 'error',
                message: 'Compilation timed out. Try a smaller document or check your connection.',
            });
        }, 180_000);
        try {
            const additionalFiles = Object.fromEntries(
                await Promise.all(
                    files.map(
                        async (file) =>
                            [file.name, new Uint8Array(await file.arrayBuffer())] as const,
                    ),
                ),
            );
            if (!compiler.current) {
                const [{ SiglumCompiler, resolveRuntime }, { default: workerUrl }] =
                    await Promise.all([
                        import('@siglum/engine'),
                        import('@siglum/engine/worker?url'),
                    ]);
                const runtime = await resolveRuntime();
                if (job.signal.aborted) return;
                compiler.current = new SiglumCompiler({
                    ...runtime,
                    workerUrl,
                    enableDocCache: false,
                });
                await compiler.current.init();
            }
            if (job.signal.aborted) return;
            const result = await compiler.current.compile(text, {
                engine,
                mainFile,
                additionalFiles,
                useCache: false,
            });
            if (job.signal.aborted) return;
            setCompiled(
                result.success
                    ? {
                          status: 'ready',
                          file: new Blob([result.pdf], { type: 'application/pdf' }),
                          log: result.log,
                      }
                    : { status: 'error', message: result.error, log: result.log },
            );
        } catch (cause) {
            if (job.signal.aborted) return;
            compiler.current?.terminate();
            compiler.current = undefined;
            const message =
                cause instanceof Error ? cause.message : 'Could not compile the document.';
            setCompiled({ status: 'error', message });
        } finally {
            window.clearTimeout(timeout);
            if (active.current === job) active.current = undefined;
        }
    };

    const pdf = compiled?.status === 'ready' ? compiled.file : undefined;
    // Object URLs belong to the current PDF preview.
    useEffect(() => {
        if (!pdf) return;
        const url = URL.createObjectURL(pdf);
        // eslint-disable-next-line react-hooks/set-state-in-effect -- URL is an external browser resource
        setPreviewUrl(url);
        return () => URL.revokeObjectURL(url);
    }, [pdf]);

    const busy = compiled?.status === 'busy';
    const hasSource = !!text.trim();
    const log = compiled && compiled.status !== 'busy' ? compiled.log : undefined;
    return (
        <div data-enter-group className={DOCUMENT_SPLIT}>
            <div
                className="flex min-w-0 flex-col"
                onInput={(event) => {
                    if (!(event.target instanceof HTMLTextAreaElement)) return;
                    sourceEditor.current = event.target;
                    setPrefix(commandAt(event.target)?.prefix ?? null);
                }}
                onKeyDownCapture={(event) => {
                    if (!(event.target instanceof HTMLTextAreaElement) || !suggestions.length)
                        return;
                    if (event.key === 'Escape') setPrefix(null);
                    if (
                        event.key === 'Tab' &&
                        !event.shiftKey &&
                        !event.ctrlKey &&
                        !event.metaKey
                    ) {
                        event.preventDefault();
                        event.stopPropagation();
                        complete(suggestions[0]);
                    }
                }}
            >
                <ImportDialog
                    open={!!importSource}
                    onOpenChange={(open) => {
                        if (!open) setImportSource(undefined);
                    }}
                    stayInTool
                    title={
                        importSource === 'archive'
                            ? 'Import project ZIP'
                            : importSource === 'main'
                              ? 'Import LaTeX source'
                              : 'Import project files'
                    }
                    into="the LaTeX project"
                    accept={
                        importSource === 'archive'
                            ? '.zip,application/zip'
                            : importSource === 'main'
                              ? '.tex,.txt,text/plain'
                              : undefined
                    }
                    multiple={importSource === 'project'}
                    maxBytes={
                        importSource === 'archive'
                            ? PROJECT_LIMIT + SOURCE_LIMIT
                            : importSource === 'main'
                              ? SOURCE_LIMIT
                              : PROJECT_LIMIT
                    }
                    onFiles={async (selection) => {
                        if (importSource === 'main') {
                            await readMain(selection[0]);
                            return;
                        }
                        if (importSource === 'archive') {
                            setProjectBusy(true);
                            try {
                                loadProject(await importLatexProject(selection[0]));
                            } finally {
                                setProjectBusy(false);
                            }
                            return;
                        }
                        const names = new Set(selection.map(({ name }) => name));
                        const combined = [
                            ...files.filter(({ name }) => !names.has(name)),
                            ...selection,
                        ];
                        checkProjectFiles(combined, mainFile);
                        setFileError('');
                        setFiles(combined);
                    }}
                />
                <TextPane
                    title="LaTeX source"
                    text={text}
                    setText={(value) => {
                        setText(value);
                        if (!value.trim()) {
                            setPrefix(null);
                            if (active.current) {
                                active.current.abort();
                                active.current = undefined;
                                compiler.current?.terminate();
                                compiler.current = undefined;
                            }
                            setCompiled(undefined);
                            setLogOpen(false);
                        }
                    }}
                    placeholder="Write or paste a LaTeX document"
                    onImportFile={() => setImportSource('main')}
                    onFileDrop={(file) => void readMain(file)}
                    wrap
                    settings={
                        hasSource && (
                            <BarSelect
                                label="Compiler"
                                value={engine}
                                onChange={setEngine}
                                options={ENGINES}
                                disabled={busy}
                                hideLabel
                                guide="latex-engine"
                            />
                        )
                    }
                    action={
                        hasSource && (
                            <Button
                                data-guide="latex-compile"
                                variant="primary"
                                size="sm"
                                disabled={busy}
                                className="btn-accent"
                                onClick={() => void compile()}
                            >
                                Compile PDF
                            </Button>
                        )
                    }
                    footer={
                        <div className="flex flex-wrap items-center gap-2 p-2">
                            <details className="w-full text-xs">
                                <summary className="w-fit cursor-pointer py-1 font-medium">
                                    Projects
                                </summary>
                                <div className="mt-2 flex flex-wrap items-center gap-2">
                                    <BarSelect
                                        label="Open a saved project"
                                        hideLabel
                                        value={
                                            projects.some(({ id }) => id === projectId)
                                                ? projectId
                                                : 'draft'
                                        }
                                        disabled={busy || projectBusy}
                                        onChange={(id) =>
                                            loadProject(
                                                projects.find((project) => project.id === id),
                                            )
                                        }
                                        options={[
                                            { value: 'draft', label: 'Current draft' },
                                            ...projects.map((project) => ({
                                                value: project.id,
                                                label: project.name,
                                            })),
                                        ]}
                                    />
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        disabled={busy || projectBusy}
                                        onClick={() => loadProject()}
                                    >
                                        New
                                    </Button>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        disabled={busy || projectBusy}
                                        onClick={() => setImportSource('archive')}
                                    >
                                        Import ZIP
                                    </Button>
                                    {hasSource && (
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            disabled={projectBusy}
                                            onClick={() =>
                                                download.start({
                                                    id: 'zip',
                                                    group: 'Data',
                                                    label: 'ZIP',
                                                    hint: 'LaTeX project',
                                                    icon: Pdf01Icon,
                                                    file:
                                                        (cleanFileName(name) || 'latex-project') +
                                                        '.zip',
                                                    build: async () => ({
                                                        data: await exportLatexProject(
                                                            text,
                                                            mainFile,
                                                            files,
                                                        ),
                                                        mime: 'application/zip',
                                                    }),
                                                })
                                            }
                                        >
                                            Export ZIP
                                        </Button>
                                    )}
                                </div>
                                <div className="mt-2 flex flex-wrap items-center gap-2">
                                    <Input
                                        aria-label="Project name"
                                        placeholder="Project name"
                                        maxLength={80}
                                        className="h-8 min-w-36 flex-1 text-xs"
                                        value={name}
                                        onChange={(event) => setName(event.target.value)}
                                    />
                                    <Button
                                        variant="primary"
                                        size="sm"
                                        disabled={!name.trim() || projectBusy}
                                        onClick={() => void storeProject()}
                                    >
                                        Save project
                                    </Button>
                                    {projects.some(({ id }) => id === projectId) && (
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            disabled={projectBusy}
                                            onClick={() => void eraseProject()}
                                        >
                                            Delete saved project
                                        </Button>
                                    )}
                                </div>
                            </details>
                            {!!suggestions.length && (
                                <div
                                    aria-label="LaTeX command suggestions"
                                    className="flex w-full flex-wrap items-center gap-2"
                                >
                                    {suggestions.map((command) => (
                                        <Button
                                            key={command}
                                            variant="outline"
                                            size="sm"
                                            className="font-mono text-xs"
                                            onClick={() => complete(command)}
                                        >
                                            {'\\' + command}
                                        </Button>
                                    ))}
                                </div>
                            )}
                            <Button
                                data-guide="latex-files"
                                variant="outline"
                                size="sm"
                                onClick={() => setImportSource('project')}
                            >
                                Project files
                            </Button>
                            {files.length > 0 && (
                                <>
                                    <span
                                        className="min-w-0 flex-1 truncate text-xs"
                                        title={files.map(({ name }) => name).join(', ')}
                                    >
                                        {files.map(({ name }) => name).join(', ')}
                                    </span>
                                    <Button variant="ghost" size="sm" onClick={() => setFiles([])}>
                                        Clear files
                                    </Button>
                                </>
                            )}
                            {fileError && (
                                <div className="w-full">
                                    <ToolError message={fileError} />
                                </div>
                            )}
                        </div>
                    }
                />
            </div>
            <Panel
                fill
                title="PDF preview"
                actions={
                    <div className="flex items-center gap-2">
                        {log && (
                            <Button
                                variant="outline"
                                size="sm"
                                aria-pressed={logOpen}
                                onClick={() => setLogOpen(!logOpen)}
                            >
                                Log
                            </Button>
                        )}
                        <DownloadButton
                            formats={
                                pdf
                                    ? [
                                          {
                                              id: 'pdf',
                                              group: 'Documents',
                                              label: 'PDF file',
                                              icon: Pdf01Icon,
                                              hint: 'Compiled document',
                                              file: 'document.pdf',
                                              isDefault: true,
                                              build: async () => ({
                                                  data: pdf,
                                                  mime: 'application/pdf',
                                              }),
                                          },
                                      ]
                                    : []
                            }
                            disabled={!pdf}
                            onPick={download.start}
                        />
                    </div>
                }
            >
                <Motion
                    motionKey={(compiled?.status ?? 'empty') + '|' + previewUrl + '|' + logOpen}
                    className="flex min-h-0 flex-1 flex-col"
                >
                    {busy ? (
                        <WorkSkeleton kind="report" label="Compiling LaTeX" />
                    ) : logOpen && log ? (
                        <pre className="overflow-auto p-4 font-mono text-xs whitespace-pre-wrap">
                            {log}
                        </pre>
                    ) : compiled?.status === 'error' ? (
                        <div className="p-4">
                            <ToolError message={compiled.message} />
                        </div>
                    ) : pdf && previewUrl ? (
                        <iframe
                            title="Compiled PDF"
                            src={previewUrl}
                            className="min-h-80 w-full flex-1 border-0"
                        />
                    ) : (
                        <Empty task="latex-compile" title="Your PDF will appear here">
                            Write or import a document and choose Compile PDF. The first compile
                            downloads the TeX engine and packages.
                        </Empty>
                    )}
                </Motion>
            </Panel>
            <FileNameDialog
                request={download.pending}
                onCancel={download.cancel}
                onConfirm={download.confirm}
            />
        </div>
    );
}

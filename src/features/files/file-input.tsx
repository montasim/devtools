import { useRef, useState, type ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { sizeLabel } from '@/features/image/image';
import { PaneImportButton } from '@/features/json/components/editor-panel';
import { ImportDialog } from '@/features/json/components/import-dialog';
import { FileDropZone, formatImportLimit } from '@/features/library/file-drop-zone';
import { useIncomingFile } from '@/features/library/file-handoff';
import {
    RemoveSourceFile,
    SourceFileList,
    SourceFileName,
} from '@/features/security/components/file-source';
import { WORKSPACE_DROP_ZONE } from '@/features/security/components/layout';
import { Panel } from '@/features/security/components/security-ui';

import { droppedFiles, MAX_FILE_BYTES, sourceFile, type SourceFile } from './file-operations';
import { folderTask, imageBatchTask, singleFileTask, type LocalFilesTask } from './specs';

export function FileInput({
    task,
    sources,
    onAdd,
    onRemove,
    onError,
    actions,
    render,
}: {
    task: LocalFilesTask;
    sources: (SourceFile & { slot?: number })[];
    onAdd: (sources: SourceFile[], slot?: number) => void;
    onRemove: (index: number) => void;
    onError: (message: string) => void;
    actions?: ReactNode;
    render?: (sourceActions: ReactNode, source: ReactNode, sourceTitle?: ReactNode) => ReactNode;
}) {
    const [importOpen, setImportOpen] = useState(false);
    const folder = useRef<HTMLInputElement>(null);
    const revision = useRef(0);
    const compare = task === 'file-compare';
    const totalLimit =
        imageBatchTask(task) || ['zip-create', 'file-rename', 'file-duplicates'].includes(task)
            ? MAX_FILE_BYTES
            : null;
    const multiple = !singleFileTask(task);
    const accept = imageBatchTask(task)
        ? 'image/*'
        : task === 'zip-browse' || task === 'zip-extract'
          ? '.zip,application/zip'
          : undefined;
    const addSelection = (files: File[], slot?: number) => {
        revision.current++;
        onAdd(files.map(sourceFile), slot);
    };
    useIncomingFile(task, (file) => onAdd([sourceFile(file)]));
    // Compare keeps both slots visible, so neither file takes over the header.
    const headerFile = !compare && sources.length === 1 ? sources[0] : undefined;
    const slotPrompt = (slot: number) => {
        const filled = sources.find((source) => source.slot === slot);
        return filled
            ? 'Replace ' + filled.path + ': drop a file'
            : ['Drop the first file', 'Drop the second file'][slot];
    };

    const importButton = (
        <>
            <PaneImportButton
                guide={render ? 'files-source' : undefined}
                onClick={() => setImportOpen(true)}
            />
            {headerFile && <RemoveSourceFile name={headerFile.path} onRemove={() => onRemove(0)} />}
        </>
    );
    const source = (
        <>
            <ImportDialog
                open={importOpen}
                onOpenChange={setImportOpen}
                stayInTool
                title={multiple ? 'Import source files' : 'Import source file'}
                into={render ? 'this workspace' : 'the source panel'}
                accept={accept}
                multiple={multiple}
                maxBytes={imageBatchTask(task) ? MAX_FILE_BYTES : null}
                onFiles={addSelection}
            />
            {folderTask(task) && (
                <input
                    hidden
                    type="file"
                    multiple
                    aria-label="Choose source folder"
                    ref={(node) => {
                        folder.current = node;
                        node?.setAttribute('webkitdirectory', '');
                    }}
                    onChange={(event) => {
                        revision.current++;
                        const { files } = event.currentTarget;
                        if (files?.length) onAdd(Array.from(files, sourceFile));
                        event.currentTarget.value = '';
                    }}
                />
            )}
            <div
                className={
                    render
                        ? sources.length
                            ? 'shrink-0'
                            : 'flex min-h-64 flex-1 flex-col justify-center'
                        : 'min-h-full'
                }
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                    event.preventDefault();
                    const id = ++revision.current;
                    const transfer = event.dataTransfer;
                    const work = folderTask(task)
                        ? droppedFiles(transfer)
                        : Promise.resolve(Array.from(transfer.files, sourceFile));
                    void work.then(
                        (files) => {
                            if (revision.current !== id) return;
                            if (files.length) onAdd(files);
                            else onError('No files were found in the selection.');
                        },
                        (error: Error) => {
                            if (revision.current === id) onError(error.message);
                        },
                    );
                }}
            >
                {(!render || !sources.length) && (
                    <div
                        className={
                            render
                                ? 'flex'
                                : 'grid gap-2 p-4 sm:grid-cols-[repeat(auto-fit,minmax(min(14rem,100%),1fr))]'
                        }
                    >
                        {(compare ? [0, 1] : [-1]).map((slot) => (
                            <FileDropZone
                                key={slot}
                                className={render ? WORKSPACE_DROP_ZONE : undefined}
                                accept={accept}
                                multiple={slot === -1 && multiple}
                                onChooseFiles={(files) =>
                                    addSelection(files, slot === -1 ? undefined : slot)
                                }
                                onDropFiles={
                                    slot === -1
                                        ? undefined
                                        : (files) => addSelection([files[0]], slot)
                                }
                                prompt={
                                    compare
                                        ? slotPrompt(slot)
                                        : sources.length && singleFileTask(task)
                                          ? 'Drop a replacement file'
                                          : singleFileTask(task)
                                            ? 'Drop a file here'
                                            : render
                                              ? 'Drop images here'
                                              : 'Drop files here'
                                }
                                hint={
                                    totalLimit === null
                                        ? undefined
                                        : `Up to ${formatImportLimit(totalLimit)} total`
                                }
                            />
                        ))}
                    </div>
                )}
                {!headerFile && sources.length > 0 && (
                    <SourceFileList count={sources.length}>
                        <ul
                            className={
                                'sec-cascade divide-y divide-slate-100 border-slate-100 dark:divide-white/5 dark:border-white/10 ' +
                                (render ? 'max-h-36 overflow-y-auto border-b' : 'border-t')
                            }
                        >
                            {sources.map(({ file, path }, index) => (
                                <li
                                    key={index}
                                    className="flex min-w-0 items-center justify-between gap-2 px-4 py-2 text-sm"
                                >
                                    <span className="min-w-0">
                                        <span className="block wrap-anywhere font-medium">
                                            {path}
                                        </span>
                                        <span className="text-xs text-slate-500">
                                            {sizeLabel(file.size)}
                                        </span>
                                    </span>
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        aria-label={'Remove ' + path}
                                        onClick={() => onRemove(index)}
                                    >
                                        Remove
                                    </Button>
                                </li>
                            ))}
                        </ul>
                    </SourceFileList>
                )}
            </div>
        </>
    );
    const sourceTitle = headerFile && (
        <SourceFileName file={headerFile.file} name={headerFile.path} />
    );
    if (render) return render(importButton, source, sourceTitle);
    return (
        <Panel
            title={sourceTitle || (singleFileTask(task) ? 'Source file' : 'Source files')}
            fill
            guide="files-source"
            actions={
                <>
                    {folderTask(task) && (
                        <Button variant="outline" size="sm" onClick={() => folder.current?.click()}>
                            Choose folder
                        </Button>
                    )}
                    {importButton}
                    {actions}
                </>
            }
        >
            {source}
        </Panel>
    );
}

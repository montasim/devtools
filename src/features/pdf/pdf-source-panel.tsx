import { ImportDialog } from '@/features/json/components/import-dialog';
import { useState, type ComponentProps, type ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { sizeLabel } from '@/features/image/image';
import { PaneImportButton } from '@/features/json/components/editor-panel';
import { FileDropZone, formatImportLimit } from '@/features/library/file-drop-zone';
import { type IncomingSettings, useIncomingFile } from '@/features/library/file-handoff';
import {
    RemoveSourceFile,
    SourceFileList,
    SourceFileName,
} from '@/features/security/components/file-source';
import { FILE_WORKSPACE, WORKSPACE_DROP_ZONE } from '@/features/security/components/layout';
import { Panel } from '@/features/security/components/security-ui';

import { PDF_MAX_BYTES } from './limits';
import { acceptsManyPdfs, pdfAccept, pdfWorkflowSlug, type PdfWorkflowTask } from './pdf-workflows';

export function PdfWorkspace({
    task,
    files,
    pick,
    remove,
    move,
    needsUpload = !files.length,
    options,
    children,
    actions,
    fullScreen,
    compactSource = false,
    ...panel
}: Omit<ComponentProps<typeof Panel>, 'guide' | 'fill'> & {
    task: PdfWorkflowTask;
    files: File[];
    /** settings: chosen before the page opened (file chat), by setting key. */
    pick: (files: File[], settings?: IncomingSettings) => void;
    remove: (index: number) => void;
    move?: (index: number, step: number) => void;
    needsUpload?: boolean;
    compactSource?: boolean;
    options?: ReactNode;
}) {
    const slug = pdfWorkflowSlug(task);
    const multiple = acceptsManyPdfs(slug);
    const [importOpen, setImportOpen] = useState(false);
    const headerFile = !fullScreen && compactSource && files.length === 1 ? files[0] : undefined;
    useIncomingFile(task, (file, settings) => pick([file], settings));
    return (
        <div
            className={FILE_WORKSPACE}
            data-enter-group
            onDragOver={(event) => {
                if (!fullScreen && event.dataTransfer.types.includes('Files'))
                    event.preventDefault();
            }}
            onDrop={(event) => {
                if (fullScreen || !event.dataTransfer.files.length) return;
                event.preventDefault();
                pick(Array.from(event.dataTransfer.files));
            }}
        >
            <ImportDialog
                open={importOpen}
                onOpenChange={setImportOpen}
                stayInTool
                title={multiple ? 'Import source files' : 'Import source file'}
                into="this workspace"
                accept={pdfAccept(slug)}
                multiple={multiple}
                maxBytes={PDF_MAX_BYTES}
                onFiles={pick}
            />
            <Panel
                {...panel}
                title={headerFile ? <SourceFileName file={headerFile} /> : panel.title}
                fill
                fullScreen={fullScreen}
                guide="pdf-result"
                actions={
                    <>
                        {!fullScreen && (
                            <PaneImportButton
                                guide="pdf-source"
                                onClick={() => setImportOpen(true)}
                            />
                        )}
                        {headerFile && (
                            <RemoveSourceFile name={headerFile.name} onRemove={() => remove(0)} />
                        )}
                        {actions}
                    </>
                }
            >
                {!fullScreen && !headerFile && !!files.length && (
                    <SourceFileList count={files.length}>
                        <ul
                            aria-label="Source files"
                            className="sec-cascade max-h-36 shrink-0 divide-y divide-slate-100 overflow-y-auto border-b border-slate-100 dark:divide-white/10 dark:border-white/10"
                        >
                            {files.map((file, index) => (
                                <li
                                    key={index}
                                    className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 text-sm"
                                >
                                    <span className="min-w-0 flex-1 wrap-anywhere font-medium">
                                        {file.name}
                                        <span className="ml-2 text-xs font-normal text-slate-500">
                                            {sizeLabel(file.size)}
                                        </span>
                                    </span>
                                    {move && files.length > 1 && (
                                        <>
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                aria-label={'Move ' + file.name + ' earlier'}
                                                disabled={!index}
                                                onClick={() => move(index, -1)}
                                            >
                                                ↑
                                            </Button>
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                aria-label={'Move ' + file.name + ' later'}
                                                disabled={index === files.length - 1}
                                                onClick={() => move(index, 1)}
                                            >
                                                ↓
                                            </Button>
                                        </>
                                    )}
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        aria-label={'Remove ' + file.name}
                                        onClick={() => remove(index)}
                                    >
                                        Remove
                                    </Button>
                                </li>
                            ))}
                        </ul>
                    </SourceFileList>
                )}
                {!fullScreen && options}
                {!fullScreen && needsUpload && (
                    <div className="flex min-h-64 flex-1 items-center">
                        <FileDropZone
                            className={WORKSPACE_DROP_ZONE}
                            compact={files.length > 0}
                            accept={pdfAccept(slug)}
                            multiple={multiple}
                            onChooseFiles={pick}
                            prompt={
                                files.length
                                    ? 'Drop more files'
                                    : slug === 'images-to-pdf'
                                      ? 'Drop images here'
                                      : multiple
                                        ? 'Drop files here'
                                        : 'Drop a file here'
                            }
                            hint={`Up to ${formatImportLimit(PDF_MAX_BYTES)}${multiple ? ' total' : ''}`}
                        />
                    </div>
                )}
                {children}
            </Panel>
        </div>
    );
}

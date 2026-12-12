import { ImportDialog } from '@/features/json/components/import-dialog';
import {
    ArrowDown01Icon,
    ArrowUp01Icon,
    Cancel01Icon,
    File01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useState, type ComponentProps, type ReactNode } from 'react';

import { DropArea, InspectorSection, ModeLayout, StatusSpacer } from '@/components/workspace/mode';
import { cn } from '@/lib/utils';

import { Button } from '@/components/ui/button';
import { sizeLabel } from '@/features/image/image';
import { PaneImportButton } from '@/features/json/components/editor-panel';
import { formatImportLimit } from '@/features/library/file-drop-zone';
import { type IncomingSettings, useIncomingFile } from '@/features/library/file-handoff';
import { RemoveSourceFile } from '@/features/security/components/file-source';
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
            className={cn(
                'flex h-full min-h-[420px] flex-col',
                fullScreen && 'fixed inset-0 z-40 h-auto bg-surface',
            )}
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
            <ModeLayout
                sheet={typeof panel.title === 'string' ? panel.title : 'Settings'}
                options={
                    <>
                        {!fullScreen && panel.settings}
                        <span className="ml-auto flex flex-wrap items-center gap-2">
                            {!fullScreen && (
                                <PaneImportButton
                                    guide="pdf-source"
                                    onClick={() => setImportOpen(true)}
                                />
                            )}
                            {headerFile && (
                                <RemoveSourceFile
                                    name={headerFile.name}
                                    onRemove={() => remove(0)}
                                />
                            )}
                            {actions}
                        </span>
                    </>
                }
                inspector={
                    !fullScreen &&
                    files.length > 0 && (
                        <InspectorSection title={files.length > 1 ? 'Files, in order' : 'Document'}>
                            <ul aria-label="Source files" className="sec-cascade grid gap-1.5">
                                {files.map((file, index) => (
                                    <li key={index} className="flex min-w-0 items-center gap-1">
                                        <span
                                            className="min-w-0 flex-1 truncate text-ink"
                                            title={file.name}
                                        >
                                            {file.name}
                                        </span>
                                        <span className="shrink-0 text-subtle">
                                            {sizeLabel(file.size)}
                                        </span>
                                        {move && files.length > 1 && (
                                            <>
                                                <Button
                                                    variant="ghost"
                                                    size="icon-sm"
                                                    aria-label={'Move ' + file.name + ' earlier'}
                                                    disabled={!index}
                                                    onClick={() => move(index, -1)}
                                                >
                                                    <HugeiconsIcon icon={ArrowUp01Icon} />
                                                </Button>
                                                <Button
                                                    variant="ghost"
                                                    size="icon-sm"
                                                    aria-label={'Move ' + file.name + ' later'}
                                                    disabled={index === files.length - 1}
                                                    onClick={() => move(index, 1)}
                                                >
                                                    <HugeiconsIcon icon={ArrowDown01Icon} />
                                                </Button>
                                            </>
                                        )}
                                        <Button
                                            variant="ghost"
                                            size="icon-sm"
                                            aria-label={'Remove ' + file.name}
                                            onClick={() => remove(index)}
                                        >
                                            <HugeiconsIcon icon={Cancel01Icon} />
                                        </Button>
                                    </li>
                                ))}
                            </ul>
                        </InspectorSection>
                    )
                }
                status={
                    files.length > 0 && (
                        <>
                            <span>
                                {files.length} {files.length === 1 ? 'file' : 'files'}
                            </span>
                            <StatusSpacer />
                            <span>
                                {sizeLabel(files.reduce((total, file) => total + file.size, 0))}
                            </span>
                        </>
                    )
                }
            >
                {!fullScreen && needsUpload ? (
                    <DropArea
                        icon={File01Icon}
                        title={
                            files.length
                                ? 'Drop more files'
                                : slug === 'images-to-pdf'
                                  ? 'Drop images'
                                  : multiple
                                    ? 'Drop PDFs'
                                    : 'Drop a PDF'
                        }
                        hint={`Up to ${formatImportLimit(PDF_MAX_BYTES)}${multiple ? ' in total' : ''}. Protected files ask for their password here.`}
                        button={
                            slug === 'images-to-pdf'
                                ? 'Choose images'
                                : multiple
                                  ? 'Choose PDFs'
                                  : 'Choose PDF'
                        }
                        accept={pdfAccept(slug)}
                        multiple={multiple}
                        onFiles={pick}
                        paste={false}
                    />
                ) : (
                    <div
                        data-guide="pdf-result"
                        className="flex min-h-0 flex-1 flex-col overflow-auto bg-canvas"
                    >
                        {!fullScreen && options}
                        {children}
                    </div>
                )}
            </ModeLayout>
        </div>
    );
}

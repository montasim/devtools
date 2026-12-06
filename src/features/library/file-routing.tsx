import { Link, useNavigate } from '@tanstack/react-router';
import { createContext, type ReactNode, useCallback, useContext, useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { isSecurityTask, type TaskId, taskLink, toolOf } from '@/features/json/tasks/registry';
import { documentKey } from '@/features/json/workspace-keys';
import { useWorkspaceStore } from '@/stores/workspace-store';

import { acceptsFileFormat, detectFileFormat } from './file-format';
import { stageFileImport } from './file-handoff';
import { loadIntoWorkspace } from './open-in-workspace';
import { usePastedInput } from './paste-input';

type Transfer = {
    file: File;
    format: NonNullable<Awaited<ReturnType<typeof detectFileFormat>>>;
    from: TaskId;
};
const noRedirect = async () => false;
const FileRouting = createContext<{ task?: TaskId; redirect: (file: File) => Promise<boolean> }>({
    redirect: noRedirect,
});
export const useFileRouting = () => useContext(FileRouting).redirect;

export function useFileDestination(sourceTask?: TaskId) {
    const { task } = useContext(FileRouting);
    const from = sourceTask ?? task;
    return async (file: File) => {
        const format = await detectFileFormat(file).catch(() => undefined);
        if (!format || (from && toolOf(from).id === toolOf(format.task).id)) return;
        return { file, format };
    };
}

export function fileDestinationName(task: TaskId) {
    return task === 'pdf-pages' ? 'PDF Tools' : toolOf(task).name;
}

export function FileDestinationLink({
    task,
    onOpen,
    busy,
    className,
}: {
    task: TaskId;
    onOpen: () => void;
    busy?: boolean;
    className?: string;
}) {
    return (
        <Link
            {...taskLink(task)}
            className={className}
            aria-disabled={busy || undefined}
            onClick={(event) => {
                if (busy) {
                    event.preventDefault();
                    return;
                }
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                event.preventDefault();
                onOpen();
            }}
        >
            Open in {fileDestinationName(task)}
        </Link>
    );
}

export function useOpenFileInTool() {
    const navigate = useNavigate();
    return async ({ file, format }: Pick<Transfer, 'file' | 'format'>) => {
        if (format.file) stageFileImport(format.task, file);
        else {
            if (file.size > 5 * 1024 * 1024) throw new Error('Choose a file up to 5 MB.');
            const content = await file.text();
            if (isSecurityTask(format.task)) usePastedInput.getState().open(format.task, content);
            else {
                const key = documentKey(format.task);
                const previous = useWorkspaceStore.getState().docs[key] ?? '';
                loadIntoWorkspace({ task: format.task, content });
                if (previous.trim())
                    toast(`Opened ${file.name}`, {
                        action: {
                            label: 'Undo',
                            onClick: () => useWorkspaceStore.getState().setDoc(key, previous),
                        },
                    });
            }
        }
        await navigate(taskLink(format.task));
    };
}

export function FileRoutingProvider({ task, children }: { task: TaskId; children: ReactNode }) {
    const [pending, setPending] = useState<Transfer>();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const openFile = useOpenFileInTool();
    const redirect = useCallback(
        async (file: File) => {
            const format = await detectFileFormat(file).catch(() => undefined);
            if (!format || acceptsFileFormat(task, format)) return false;
            setError('');
            setPending({ file, format, from: task });
            return true;
        },
        [task],
    );

    const open = async (transfer: Transfer) => {
        setBusy(true);
        try {
            await openFile(transfer);
            setPending(undefined);
        } catch (cause) {
            setError(cause instanceof Error ? cause.message : 'Couldn’t open that file.');
        } finally {
            setBusy(false);
        }
    };

    const current = pending?.from === task ? pending : undefined;
    const target = current ? fileDestinationName(current.format.task) : '';
    return (
        <FileRouting.Provider value={{ task, redirect }}>
            {children}
            <Dialog
                open={!!current}
                onOpenChange={(next) => !next && !busy && setPending(undefined)}
            >
                {current && (
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle>Open this file in {target}</DialogTitle>
                            <DialogDescription>
                                {toolOf(task).name} can’t read this {current.format.name} file. Open
                                the original in {target}.
                            </DialogDescription>
                        </DialogHeader>
                        {error && (
                            <p role="alert" className="mt-3 text-sm text-rose-600">
                                {error}
                            </p>
                        )}
                        <DialogFooter className="mt-5">
                            <DialogClose asChild>
                                <Button size="sm" variant="outline" disabled={busy}>
                                    Cancel
                                </Button>
                            </DialogClose>
                            <Button asChild size="sm" variant="primary">
                                <FileDestinationLink
                                    task={current.format.task}
                                    busy={busy}
                                    onOpen={() => void open(current)}
                                />
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                )}
            </Dialog>
        </FileRouting.Provider>
    );
}

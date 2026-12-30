import {
    AlertCircleIcon,
    ArrowDown01Icon,
    ClipboardIcon,
    FileImportIcon,
    FolderOpenIcon,
    Link01Icon,
    Upload04Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useRef, useState, type DragEvent, type ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { CodeInput, CodeSurface, Pane } from '@/components/ui/code';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { CodeLinesSkeleton } from '@/components/ui/code-lines-skeleton';
import { EditorTab, EditorTabs } from '@/components/ui/ide';
import { Input } from '@/components/ui/input';
import { SkeletonRegion } from '@/components/ui/skeleton';
import { ToolArt } from '@/components/ui/tool-art';
import { useToolHelp } from '@/hooks/use-tool-help';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { isTooLong, openWorkbook, opensWorkbooks, sheetSpot, tooLong } from '@/lib/open-workbook';
import { isWorkbook, WORKBOOK_ACCEPT } from '@/lib/workbook-types';
import { useOpenSheets } from '@/stores/open-sheets';
import { byteLabel } from '@/lib/text-counts';
import {
    fetchText,
    sourcePrompt,
    readTextFile,
    TEXT_FILE_ACCEPT,
    TEXT_LIMIT,
} from '@/lib/text-import';
import { ART_HUES } from '@/lib/tool-art';
import type { TextMark } from '@/lib/text-marks';
import { useTouchText } from '@/hooks/use-phone';
import { cn } from '@/lib/utils';
import { t } from '@/lib/language';
import { textHelp } from '@/lib/tool-help';

const FILE_LABELS: Record<string, string> = { Markdown: 'MD', HTML: 'HTML' };

const hasFiles = (event: DragEvent) => event.dataTransfer.types.includes('Files');

function ImportError({ children }: { children: ReactNode }) {
    return (
        <p
            role="alert"
            className="flex items-start gap-1.5 text-xs text-destructive [&>svg]:mt-px [&>svg]:size-[15px] [&>svg]:flex-none"
        >
            <HugeiconsIcon icon={AlertCircleIcon} />
            {t(children)}
        </p>
    );
}

function UrlDialog({
    open,
    onOpenChange,
    onText,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onText: (text: string) => void;
}) {
    const [address, setAddress] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const load = async () => {
        setError('');
        setBusy(true);
        try {
            onText(await fetchText(address));
            onOpenChange(false);
            setAddress('');
        } catch (problem) {
            setError(problem instanceof Error ? problem.message : String(problem));
        } finally {
            setBusy(false);
        }
    };
    return (
        <Dialog
            open={open}
            onOpenChange={(next) => {
                if (!next) setError('');
                onOpenChange(next);
            }}
        >
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>{t('Open text from a web address')}</DialogTitle>
                    <DialogDescription>
                        {t('Your browser reads the page directly. Up to 5 MB of text.')}
                    </DialogDescription>
                </DialogHeader>
                <form
                    className="grid gap-2"
                    onSubmit={(event) => {
                        event.preventDefault();
                        if (!busy && address.trim()) void load();
                    }}
                >
                    <Input
                        type="url"
                        icon={Link01Icon}
                        autoFocus
                        aria-label={t('Web address')}
                        placeholder="https://example.com/notes.txt"
                        value={address}
                        disabled={busy}
                        aria-invalid={Boolean(error)}
                        onChange={(event) => {
                            setAddress(event.target.value);
                            setError('');
                        }}
                    />
                    {busy ? (
                        <span
                            aria-hidden
                            className="h-1 w-full rounded-full bg-muted motion-safe:animate-pulse"
                        />
                    ) : null}
                    {error ? <ImportError>{error}</ImportError> : null}
                    <DialogFooter>
                        <Button type="button" size="sm" onClick={() => onOpenChange(false)}>
                            {t('Cancel')}
                        </Button>
                        <Button
                            type="submit"
                            variant="primary"
                            size="sm"
                            aria-busy={busy}
                            disabled={busy || !address.trim()}
                        >
                            {t('Open')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

function TextSource({
    title = 'Input',
    label = title,
    value,
    onChange,
    what = 'text',
    pad,
    jumpTo,
    pasted,
    onPaste,
    bare,
    compact,
    extra,
    limit = TEXT_LIMIT,
    onFile,
    onFiles,
    file,
    marks,
    tabs,
    grid,
}: {
    title?: string;
    label?: string;
    value: string;
    onChange: (value: string) => void;
    what?: string;
    pad?: 'sm' | 'md';
    jumpTo?: { line: number; at: number };
    pasted?: boolean;
    onPaste?: () => void;
    bare?: boolean;
    compact?: boolean;
    extra?: ReactNode;
    limit?: string;
    onFile?: (file: File) => void | Promise<void>;
    onFiles?: (files: File[]) => void | Promise<void>;
    file?: { name: string; size: number; onClose: () => void };
    marks?: TextMark[];
    tabs?: ReactNode;
    grid?: ReactNode;
}) {
    const picker = useRef<HTMLInputElement>(null);
    const worded = useTouchText();
    const depth = useRef(0);
    const [dragging, setDragging] = useState(false);
    const [linking, setLinking] = useState(false);
    const [error, setError] = useState('');
    const [opening, setOpening] = useState(false);
    const toolId = useToolIdentity()?.id ?? '';
    const isTable = opensWorkbooks(toolId);
    const spot = sheetSpot(toolId, label);
    const sheets = useOpenSheets((store) => store.books[spot]);
    const failed = useOpenSheets((store) => store.failed);
    const [tried, setTried] = useState<File>();
    const helpWith = useToolHelp();
    const turn = useRef(0);
    const begin = () => {
        setError('');
        if (failed) useOpenSheets.getState().fail(undefined);
        turn.current += 1;
        return turn.current;
    };
    const take = (text: string) => {
        begin();
        setOpening(false);
        onChange(text);
    };
    const read = async (files: File[], chosen: File, isLatest: () => boolean) => {
        if (onFiles) return onFiles(files);
        if (onFile) return onFile(chosen);
        const text =
            isTable && isWorkbook(chosen.name)
                ? await openWorkbook(toolId, spot, chosen, isLatest)
                : await readTextFile(chosen);
        if (isLatest()) take(text);
    };
    const open = (files: File[]) => {
        const [chosen] = files;
        if (!chosen) return;
        const own = begin();
        setTried(onFiles || onFile ? undefined : chosen);
        const isLatest = () => turn.current === own;
        setOpening(files.some((file) => isWorkbook(file.name)));
        read(files, chosen, isLatest)
            .catch((problem: unknown) => {
                if (onFiles || isLatest())
                    setError(problem instanceof Error ? problem.message : String(problem));
            })
            .finally(() => {
                if (isLatest()) setOpening(false);
            });
    };
    const paste = () => {
        onPaste?.();
        setTried(undefined);
        navigator.clipboard
            .readText()
            .then(take, () =>
                setError(
                    'The browser didn’t allow reading the clipboard. Press Ctrl+V in the box.',
                ),
            );
    };
    const chooseFile = () => picker.current?.click();
    const ways = (
        <span className="pointer-events-auto flex flex-wrap justify-center gap-2">
            <Button size="sm" onClick={paste}>
                <HugeiconsIcon icon={ClipboardIcon} />
                {t('Paste')}
            </Button>
            <Button size="sm" onClick={chooseFile}>
                <HugeiconsIcon icon={FolderOpenIcon} />
                {t('Open file')}
            </Button>
            <Button size="sm" onClick={() => setLinking(true)}>
                <HugeiconsIcon icon={Link01Icon} />
                {t('From URL')}
            </Button>
        </span>
    );
    const better =
        error && toolId && tried ? helpWith(toolId, tried, textHelp(tried.name)) : undefined;
    const problem = error || (failed?.toolId === toolId ? failed.message : '');
    const body = (
        <div
            className="relative flex min-h-0 flex-1 flex-col"
            onDragEnter={(event) => {
                if (!hasFiles(event)) return;
                event.preventDefault();
                depth.current += 1;
                setDragging(true);
            }}
            onDragOver={(event) => {
                if (!hasFiles(event)) return;
                event.preventDefault();
                event.stopPropagation();
                event.dataTransfer.dropEffect = 'copy';
            }}
            onDragLeave={(event) => {
                if (!hasFiles(event)) return;
                depth.current = Math.max(0, depth.current - 1);
                if (!depth.current) setDragging(false);
            }}
            onDrop={(event) => {
                if (!hasFiles(event)) return;
                event.preventDefault();
                event.stopPropagation();
                depth.current = 0;
                setDragging(false);
                open([...event.dataTransfer.files]);
            }}
        >
            {grid ? (
                <CodeSurface pad="none">
                    {grid}
                    {value ? null : (
                        <span className="grid justify-items-start gap-3 px-5 pb-5 text-xs text-muted-foreground">
                            {t('Or paste or open a table')} · {t(limit)}
                            {ways}
                        </span>
                    )}
                </CodeSurface>
            ) : (
                <CodeSurface pad={pad}>
                    <CodeInput
                        label={label}
                        value={value}
                        onChange={take}
                        jumpTo={jumpTo}
                        short={compact}
                        marks={marks}
                    />
                </CodeSurface>
            )}
            {file && !value ? (
                <div className="pointer-events-none absolute inset-0 grid place-items-center p-5">
                    <div className="grid justify-items-center gap-2 text-center">
                        <HugeiconsIcon icon={FileImportIcon} className="size-7 text-primary" />
                        <span className="max-w-full text-sm font-medium break-all text-foreground">
                            {file.name}
                        </span>
                        <span className="text-xs text-muted-foreground">
                            {byteLabel(file.size)} {t('· read on this device')}
                        </span>
                        <span className="pointer-events-auto flex flex-wrap justify-center gap-2">
                            <Button size="sm" onClick={chooseFile}>
                                <HugeiconsIcon icon={FolderOpenIcon} />
                                {t('Open another')}
                            </Button>
                            <Button size="sm" onClick={file.onClose}>
                                {t('Close file')}
                            </Button>
                        </span>
                    </div>
                </div>
            ) : null}
            {value || file || grid ? null : (
                <div
                    data-slot="source-empty"
                    className="@container-size pointer-events-none absolute inset-0 grid place-items-center p-5"
                >
                    <div
                        className={cn(
                            'grid justify-items-center text-center [@container(height<280px)]:gap-2 [@container(height<280px)]:[&>[data-slot=art]]:hidden',
                            compact ? 'gap-2' : 'gap-4',
                        )}
                    >
                        {compact ? null : (
                            <ToolArt
                                size="compact"
                                play
                                recipe={{
                                    scene: 'doc',
                                    fx: 'plain',
                                    a: FILE_LABELS[what] ?? 'TXT',
                                    b: '',
                                    icon: '',
                                    hue: ART_HUES.blue,
                                }}
                            />
                        )}
                        <span className="text-sm font-medium text-foreground">
                            {worded(sourcePrompt(what))}
                        </span>
                        <span className="text-xs text-muted-foreground">{t(limit)}</span>
                        {compact ? null : ways}
                    </div>
                </div>
            )}
            {opening ? (
                <CodeSurface pad={pad}>
                    <SkeletonRegion label="Opening the file">
                        <CodeLinesSkeleton count={8} />
                    </SkeletonRegion>
                </CodeSurface>
            ) : null}
            {problem ? (
                <div className="absolute inset-x-3 bottom-3 rounded-lg border border-destructive/40 bg-destructive-soft px-2.5 py-2">
                    <ImportError>{worded(problem)}</ImportError>
                    {better ? (
                        <Button size="sm" onClick={better.run}>
                            {t(better.label)}
                        </Button>
                    ) : null}
                </div>
            ) : null}
            <div
                aria-hidden={!dragging}
                className={cn(
                    'pointer-events-none absolute inset-2 grid place-items-center rounded-lg border-2 border-dashed border-primary bg-primary-soft/85 text-primary-text motion-safe:transition-opacity motion-safe:duration-150',
                    dragging ? 'opacity-100' : 'opacity-0',
                )}
            >
                <span className="grid justify-items-center gap-1.5 text-sm font-medium [&>svg]:size-6">
                    <HugeiconsIcon icon={Upload04Icon} />
                    {t('Drop to open the file here')}
                </span>
            </div>
            <input
                ref={picker}
                type="file"
                accept={
                    onFile
                        ? undefined
                        : isTable
                          ? `${TEXT_FILE_ACCEPT},${WORKBOOK_ACCEPT}`
                          : TEXT_FILE_ACCEPT
                }
                multiple={Boolean(onFiles)}
                hidden
                onChange={(event) => {
                    open([...(event.target.files ?? [])]);
                    event.target.value = '';
                }}
            />
            <UrlDialog open={linking} onOpenChange={setLinking} onText={take} />
        </div>
    );
    const isSheet = sheets?.some(({ text }) => text === value);
    const strip = (
        <>
            {tabs}
            {!onFiles && sheets && sheets.length > 1 && isSheet ? (
                <EditorTabs label="Sheets">
                    {sheets.map((sheet) => (
                        <EditorTab
                            key={sheet.name}
                            active={sheet.text === value}
                            onClick={() =>
                                isTooLong(sheet)
                                    ? setError(tooLong(sheet).message)
                                    : take(sheet.text)
                            }
                        >
                            {sheet.hidden ? t('{{a}} (hidden)', { a: sheet.name }) : sheet.name}
                        </EditorTab>
                    ))}
                </EditorTabs>
            ) : null}
        </>
    );
    if (bare)
        return (
            <>
                {strip}
                {body}
            </>
        );
    return (
        <Pane
            title={title}
            actions={
                <>
                    {extra}
                    <Button
                        variant="ghost"
                        size="sm"
                        title={t('Paste')}
                        aria-pressed={pasted}
                        onClick={paste}
                    >
                        <HugeiconsIcon icon={ClipboardIcon} />
                        <span className={extra ? 'max-[1400px]:sr-only' : undefined}>
                            {t('Paste')}
                        </span>
                    </Button>
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="sm" title={t('Import')}>
                                <HugeiconsIcon icon={FileImportIcon} />
                                <span className={extra ? 'max-[1400px]:sr-only' : undefined}>
                                    {t('Import')}
                                </span>
                                <HugeiconsIcon icon={ArrowDown01Icon} />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" fit>
                            <DropdownMenuItem onSelect={chooseFile}>
                                <HugeiconsIcon icon={FolderOpenIcon} />
                                {t('From file…')}
                            </DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => setLinking(true)}>
                                <HugeiconsIcon icon={Link01Icon} />
                                {t('From URL…')}
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </>
            }
        >
            {strip}
            {body}
        </Pane>
    );
}

export { TextSource };

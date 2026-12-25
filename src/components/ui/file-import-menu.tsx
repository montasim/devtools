import { useState, type ReactNode } from 'react';
import {
    ArrowDown01Icon,
    FileImportIcon,
    FolderOpenIcon,
    Link01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { type VariantProps } from 'class-variance-authority';

import { pickFile } from '@/hooks/use-tool-shortcuts';
import { Button, buttonVariants } from '@/components/ui/button';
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
import { Input } from '@/components/ui/input';
import { urlProblem } from '@/lib/text-import';
import { t } from '@/lib/language';

type FileImportMenuProps = {
    onFiles: (files: File[]) => void;
    accept?: string;
    multiple?: boolean;
    label?: string;
    fileLabel?: string;
    urlLabel?: string;
    title?: string;
    description?: string;
    placeholder?: string;
    icon?: IconSvgElement;
    variant?: VariantProps<typeof buttonVariants>['variant'];
    size?: VariantProps<typeof buttonVariants>['size'];
    children?: ReactNode;
    urlOnly?: boolean;
};

function fileNameFromUrl(address: string, type: string) {
    try {
        const name = new URL(address).pathname.split('/').filter(Boolean).pop();
        if (name) return name.includes('.') ? name : `${name}.${type.split('/')[1] ?? 'bin'}`;
    } catch {
        return 'download';
    }
    return 'download';
}

export function FileImportMenu({
    onFiles,
    accept,
    multiple = false,
    label = 'Import',
    fileLabel = 'From file…',
    urlLabel = 'From URL…',
    title = 'Open a file from a web address',
    description = 'The file is fetched in your browser and stays on this device.',
    placeholder = 'https://example.com/file',
    icon = FileImportIcon,
    variant = 'ghost',
    size = 'sm',
    children,
    urlOnly = false,
}: FileImportMenuProps) {
    const [urlOpen, setUrlOpen] = useState(false);
    const [address, setAddress] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const chooseFile = () => pickFile(onFiles, multiple, accept);
    const loadUrl = async () => {
        const wrong = urlProblem(address);
        setError(wrong ?? '');
        if (wrong) return;
        setBusy(true);
        try {
            const response = await fetch(address.trim());
            if (!response.ok) throw new Error(`The file could not be loaded (${response.status}).`);
            const blob = await response.blob();
            onFiles([
                new File([blob], fileNameFromUrl(address.trim(), blob.type), {
                    type: blob.type || 'application/octet-stream',
                }),
            ]);
            setUrlOpen(false);
            setAddress('');
        } catch (problem) {
            setError(problem instanceof Error ? problem.message : String(problem));
        } finally {
            setBusy(false);
        }
    };
    return (
        <>
            {urlOnly ? (
                <Button
                    variant={variant}
                    size={size}
                    onClick={() => setUrlOpen(true)}
                    type="button"
                >
                    <HugeiconsIcon icon={icon} />
                    {t(label)}
                </Button>
            ) : (
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        {children ?? (
                            <Button variant={variant} size={size}>
                                <HugeiconsIcon icon={icon} />
                                {t(label)}
                                <HugeiconsIcon icon={ArrowDown01Icon} />
                            </Button>
                        )}
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" fit>
                        <DropdownMenuItem onSelect={chooseFile}>
                            <HugeiconsIcon icon={FolderOpenIcon} />
                            {fileLabel}
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => setUrlOpen(true)}>
                            <HugeiconsIcon icon={Link01Icon} />
                            {urlLabel}
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            )}
            <Dialog
                open={urlOpen}
                onOpenChange={(open) => {
                    if (!open) setError('');
                    setUrlOpen(open);
                }}
            >
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>{t(title)}</DialogTitle>
                        <DialogDescription>{t(description)}</DialogDescription>
                    </DialogHeader>
                    <form
                        className="grid gap-2"
                        onSubmit={(event) => {
                            event.preventDefault();
                            if (!busy && address.trim()) void loadUrl();
                        }}
                    >
                        <Input
                            type="url"
                            icon={Link01Icon}
                            autoFocus
                            aria-label={t('Web address')}
                            placeholder={placeholder}
                            value={address}
                            disabled={busy}
                            aria-invalid={Boolean(error)}
                            onChange={(event) => {
                                setAddress(event.target.value);
                                setError('');
                            }}
                        />
                        {error ? <p className="m-0 text-xs text-destructive">{error}</p> : null}
                        <DialogFooter>
                            <Button type="button" onClick={() => setUrlOpen(false)} disabled={busy}>
                                {t('Cancel')}
                            </Button>
                            <Button
                                type="submit"
                                variant="primary"
                                disabled={busy || !address.trim()}
                            >
                                {busy ? t('Opening…') : t('Open file')}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </>
    );
}

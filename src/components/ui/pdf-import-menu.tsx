import { useState } from 'react';
import {
    ArrowDown01Icon,
    FileImportIcon,
    FolderOpenIcon,
    Link01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { pickFile } from '@/hooks/use-tool-shortcuts';
import { Button } from '@/components/ui/button';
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

function fileNameFromUrl(address: string) {
    try {
        const name = new URL(address).pathname.split('/').filter(Boolean).pop() ?? 'document';
        return name.toLowerCase().endsWith('.pdf') ? name : `${name}.pdf`;
    } catch {
        return 'document.pdf';
    }
}

export function PdfImportMenu({ onFile }: { onFile: (file: File) => void }) {
    const [urlOpen, setUrlOpen] = useState(false);
    const [address, setAddress] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const chooseFile = () => pickFile((files) => files[0] && onFile(files[0]));
    const loadUrl = async () => {
        setError('');
        setBusy(true);
        try {
            const response = await fetch(address.trim());
            if (!response.ok) throw new Error(`The PDF could not be loaded (${response.status}).`);
            const blob = await response.blob();
            onFile(new File([blob], fileNameFromUrl(address.trim()), { type: 'application/pdf' }));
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
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="sm">
                        <HugeiconsIcon icon={FileImportIcon} />
                        Import
                        <HugeiconsIcon icon={ArrowDown01Icon} />
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" fit>
                    <DropdownMenuItem onSelect={chooseFile}>
                        <HugeiconsIcon icon={FolderOpenIcon} />
                        From file…
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => setUrlOpen(true)}>
                        <HugeiconsIcon icon={Link01Icon} />
                        From URL…
                    </DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>
            <Dialog
                open={urlOpen}
                onOpenChange={(open) => {
                    if (!open) setError('');
                    setUrlOpen(open);
                }}
            >
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Open PDF from a web address</DialogTitle>
                        <DialogDescription>
                            The PDF is fetched in your browser and stays on this device.
                        </DialogDescription>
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
                            aria-label="Web address"
                            placeholder="https://example.com/document.pdf"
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
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                variant="primary"
                                disabled={busy || !address.trim()}
                            >
                                {busy ? 'Opening…' : 'Open PDF'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </>
    );
}

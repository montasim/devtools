import { FileUploadIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { ImportDialog } from '@/features/json/components/import-dialog';
import { detectFileFormat } from '@/features/library/file-format';
import { useOpenFileInTool } from '@/features/library/file-routing';

import { PDF_MAX_BYTES } from './limits';

/** Open the original PDF in its workspace, picking it first if only copied text remains. */
export function OpenPdfButton() {
    const [importOpen, setImportOpen] = useState(false);
    const openFile = useOpenFileInTool();

    return (
        <>
            <ImportDialog
                open={importOpen}
                onOpenChange={setImportOpen}
                title="Import original PDF"
                into="PDF Tools"
                accept="application/pdf,.pdf"
                fileLabel="PDF files"
                maxBytes={PDF_MAX_BYTES}
                destinationTask="pdf-pages"
                onFiles={async ([file]) => {
                    const format = await detectFileFormat(file);
                    if (!format) throw new Error('Couldn’t recognize the PDF file.');
                    await openFile({ file, format });
                }}
            />
            <Button
                size="icon-sm"
                variant="primary"
                aria-label="Import original PDF"
                title="Import original PDF from your computer or a URL"
                onClick={() => setImportOpen(true)}
            >
                <HugeiconsIcon icon={FileUploadIcon} size={14} />
            </Button>
        </>
    );
}

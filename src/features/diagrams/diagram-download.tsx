import { File01Icon } from '@hugeicons/core-free-icons';

import { DownloadButton } from '@/features/json/components/download-button';
import type { DownloadFormat } from '@/features/json/download/formats';
import { FileNameDialog } from '@/features/json/download/file-name-dialog';
import { useDownload } from '@/features/json/download/use-download';

export const diagramFormat = (
    id: string,
    label: string,
    file: string,
    mime: string,
    data: () => string | Blob | Promise<string | Blob>,
): DownloadFormat => ({
    id,
    label,
    file,
    icon: File01Icon,
    group: mime.startsWith('image/') ? 'Images' : 'Data',
    hint: label,
    build: async () => ({ data: await data(), mime }),
});

export function DiagramDownload({
    formats,
    showLabel,
}: {
    formats: DownloadFormat[];
    showLabel?: boolean;
}) {
    const download = useDownload();
    return (
        <>
            <DownloadButton
                formats={formats}
                disabled={!formats.length}
                onPick={download.start}
                showLabel={showLabel}
            />
            <FileNameDialog
                request={download.pending}
                onCancel={download.cancel}
                onConfirm={download.confirm}
            />
        </>
    );
}

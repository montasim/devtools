import { useCallback, useState } from 'react';
import { toast } from 'sonner';

import { saveFile } from '@/lib/download';

import { printHtml } from './documents';
import type { DownloadFormat } from './formats';

/** Download flow: ask for a name (except PDF, which the print dialog names), build, save. */
export function useDownload() {
    const [pending, setPending] = useState<DownloadFormat | null>(null);

    const start = useCallback((format: DownloadFormat) => {
        if (format.print) {
            printHtml(format.print());
            return;
        }
        setPending(format);
    }, []);

    const confirm = useCallback(
        async (file: string) => {
            const format = pending;
            setPending(null);
            if (!format?.build) return;
            try {
                const { data, mime } = await format.build();
                saveFile(data, file, mime);
                toast.success(`Downloaded ${file}`);
            } catch (e) {
                const msg = (e as Error).message;
                const tool =
                    format.id === 'docx'
                        ? 'Word tool'
                        : format.id === 'xlsx'
                          ? 'spreadsheet tool'
                          : null;
                toast.error(
                    tool && /fetch|import|load/i.test(msg)
                        ? `Couldn’t load the ${tool} — check your connection and try again`
                        : msg,
                );
            }
        },
        [pending],
    );

    return { pending, start, confirm, cancel: () => setPending(null) };
}

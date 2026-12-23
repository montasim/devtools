import { downloadBlob, downloadText } from '@/lib/download';
import type { FilesDownload } from '@/lib/files-downloads';
import { buildZip } from '@/lib/zip';
import { idleContext } from '@/tools/define';
import { saveSound } from '@/tools/media/index';
import type { MediaMade } from '@/tools/media/report';

const extensionOf = (name: string) => name.split('.').pop()?.toLowerCase() ?? '';

const LABELS: Record<string, string> = {
    mp4: 'MP4',
    webm: 'WebM',
    gif: 'GIF',
    png: 'PNG',
    jpg: 'JPEG',
    wav: 'WAV',
};

export function mediaDownloads(id: string, made: MediaMade): FilesDownload[] {
    const [first] = made.files;
    const texts = (made.texts ?? []).map((text) => ({
        label: text.label,
        run: () => downloadText(text.name, text.content, text.type),
    }));
    if (!first) return texts;
    const ext = extensionOf(first.name);
    if (made.files.length > 1)
        return [
            {
                label: `All ${made.files.length} as ${LABELS[ext] ?? ext} (.zip)`,
                run: async () => {
                    const files = made.files.map(({ name, blob }) => ({ path: name, data: blob }));
                    const { blob } = await buildZip(files, false);
                    downloadBlob(`${id}.zip`, blob);
                },
            },
        ];
    const own = {
        label: `${LABELS[ext] ?? ext.toUpperCase()} (.${ext})`,
        run: () => downloadBlob(first.name, first.blob),
    };
    if (made.kind !== 'audio') return [own, ...texts];
    return [
        own,
        ...(['MP3', 'M4A'] as const).map((format) => ({
            label: `${format} (.${format.toLowerCase()})`,
            run: async () =>
                downloadBlob(
                    first.name.replace(/\.wav$/, `.${format.toLowerCase()}`),
                    await saveSound(first.blob, format, idleContext()),
                ),
        })),
    ];
}

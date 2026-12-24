import { downloadBlob, downloadText } from '@/lib/download';
import type { FilesDownload } from '@/lib/files-downloads';
import { buildZip } from '@/lib/zip';
import { idleContext, ToolError } from '@/tools/define';
import { imageTools, saveImages } from '@/tools/images/index';
import type { ImageResult, MadeFile } from '@/tools/images/report';

const FORMATS = [
    { format: 'PNG', type: 'image/png', label: 'PNG (.png)' },
    { format: 'JPEG', type: 'image/jpeg', label: 'JPEG (.jpg)' },
    { format: 'WebP', type: 'image/webp', label: 'WebP (.webp)' },
    { format: 'AVIF', type: 'image/avif', label: 'AVIF (.avif)' },
];

export function madeFiles(result: ImageResult) {
    if (result.shown || result.pair) return [];
    const made = result.files.filter((file) => !file.source);
    const extras = made.length ? [] : (result.extras ?? []);
    return [...made, ...extras].map(
        ({ name, blob }) => new File([blob], name, { type: blob.type }),
    );
}

const extensionOf = (name: string) => name.split('.').pop()?.toLowerCase() ?? 'png';

const NAMES: Record<string, string> = {
    png: 'PNG (.png)',
    jpg: 'JPEG (.jpg)',
    webp: 'WebP (.webp)',
    avif: 'AVIF (.avif)',
    gif: 'GIF (.gif)',
};

async function downloadZip(name: string, files: { name: string; blob: Blob }[]) {
    const { blob } = await buildZip(
        files.map((file) => ({ path: file.name, data: file.blob })),
        false,
    );
    downloadBlob(`${name}.zip`, blob);
}

const changed = (files: MadeFile[], format: string, type: string) =>
    files.every((file) => file.blob.type === type)
        ? Promise.resolve(files)
        : saveImages(
              files.map((file) => (file.full ? { ...file, blob: file.full } : file)),
              format,
              idleContext(),
          );

const ownFirst = (type: string) =>
    [...FORMATS].sort((a, b) => Number(b.type === type) - Number(a.type === type));

export function imageDownloads(id: string, result: ImageResult, source?: File): FilesDownload[] {
    const made = result.files.filter((file) => !file.source);
    const [first] = made;
    const texts = (result.texts ?? []).map((text) => ({
        label: text.label,
        run: () => downloadText(text.name.split('/').pop() ?? text.name, text.content, text.type),
    }));
    const extras = (result.extras ?? []).map((extra) => ({
        label: extra.label,
        run: () => downloadBlob(extra.name, extra.blob),
    }));
    const base = result.base ?? (id || 'images');
    if (!result.exact && first) {
        const mixed = made.some((file) => file.blob.type !== first.blob.type);
        const formats = ownFirst(first.blob.type).map(({ format, type, label }) => ({
            label: made.length > 1 ? `All as ${format} (.zip)` : label,
            run: async () => {
                const saved = await changed(made, format, type);
                if (saved.length > 1) return downloadZip(base, saved);
                const [one] = saved;
                if (one) downloadBlob(one.name, one.blob);
            },
        }));
        return mixed
            ? [{ label: 'Everything (.zip)', run: () => downloadZip(base, made) }, ...formats]
            : formats;
    }
    const whole = [
        ...made,
        ...(result.extras ?? []),
        ...(result.base
            ? (result.texts ?? []).map((text) => ({
                  name: text.name,
                  blob: new Blob([text.content], { type: text.type }),
              }))
            : []),
    ];
    const pictures: FilesDownload[] =
        made.length > 1
            ? [{ label: 'Everything (.zip)', run: () => downloadZip(base, whole) }]
            : first
              ? [
                    {
                        label: NAMES[extensionOf(first.name)] ?? first.name,
                        run: () => downloadBlob(first.name, first.blob),
                    },
                ]
              : [];
    const cleaned: FilesDownload[] =
        id === 'exif-viewer' && source
            ? [{ label: 'Copy without metadata', run: () => withoutMetadata(source) }]
            : [];
    if (result.shown === 'text') return [...texts, ...pictures];
    return id === 'image-to-ico'
        ? [...extras, ...pictures]
        : [...pictures, ...extras, ...texts, ...cleaned];
}

async function withoutMetadata(source: File) {
    const tool = imageTools.find((one) => one.id === 'exif-remover');
    const result = await tool?.run([source], tool.options.parse({}), idleContext());
    const [clean] = result?.files ?? [];
    if (!clean) throw new ToolError('The copy could not be made', 'Open the photo again.');
    downloadBlob(clean.name, clean.blob);
}

console.assert(
    imageDownloads('app-icon-generator', {
        files: [1, 2].map((size) => ({
            name: `${size}.png`,
            blob: new Blob(),
            width: size,
            height: size,
        })),
        status: ['', ''],
        sections: [],
        exact: true,
    })[0]?.label === 'Everything (.zip)',
    'several made files come as one ZIP',
);

import { findTool } from '@/lib/catalog';
import type { ToolHelp } from '@/tools/define';

const KINDS: [string, RegExp][] = [
    ['pdf', /\.pdf$/i],
    ['image', /\.(?:jpe?g|png|webp|avif|gif|bmp|heic|heif|svg)$/i],
    ['video', /\.(?:mp4|m4v|mov|mkv|webm|avi)$/i],
    ['audio', /\.(?:mp3|wav|m4a|ogg|oga|opus|flac|aac)$/i],
    ['word', /\.docx$/i],
    ['excel', /\.(?:xlsx|xlsm|xlsb|xls|ods)$/i],
    ['slides', /\.pptx$/i],
    ['book', /\.epub$/i],
    ['page', /\.html?$/i],
];

const BETTER: Record<string, Record<string, string>> = {
    images: { pdf: 'pdf-to-images', video: 'video-frame-extractor', audio: 'audio-inspector' },
    pdf: {
        image: 'images-to-pdf',
        word: 'word-to-pdf',
        excel: 'excel-to-pdf',
        slides: 'powerpoint-to-pdf',
        book: 'epub-to-pdf',
        page: 'html-to-pdf',
        video: 'video-metadata',
        audio: 'audio-inspector',
    },
    media: { image: 'image-viewer', pdf: 'pdf-viewer' },
};

const FROM_TEXT: Record<string, string> = {
    pdf: 'pdf-to-text',
    image: 'image-to-text',
    audio: 'speech-to-text',
    video: 'speech-to-text',
    word: 'word-to-markdown',
    excel: 'excel-viewer',
};

const SOUND_FOR: Record<string, string> = {
    'trim-video': 'audio-trimmer',
    'change-video-speed': 'change-audio-speed',
    'video-converter': 'audio-to-wav-converter',
    'extract-audio-from-video': 'audio-to-wav-converter',
};

const TAKES_ANY = new Set(['file-to-pdf', 'file-to-images', 'merge-pdf', 'extract-pdf-images']);

export function filesIn(input: unknown): File[] {
    if (input instanceof File) return [input];
    if (Array.isArray(input)) return input.flatMap(filesIn);
    return input && typeof input === 'object' && 'file' in input ? filesIn(input.file) : [];
}

const kindOf = (name: string) => KINDS.find(([, ending]) => ending.test(name))?.[0] ?? '';

export const textHelp = (name = ''): ToolHelp | undefined =>
    FROM_TEXT[kindOf(name)] ? { tool: FROM_TEXT[kindOf(name)] } : undefined;

export function betterFor(toolId: string, group: string, name: string): ToolHelp | undefined {
    if (TAKES_ANY.has(toolId)) return undefined;
    const kind = kindOf(name);
    const video = group === 'media' && findTool(toolId)?.tool.id.includes('video');
    const tool =
        video && kind === 'audio'
            ? (SOUND_FOR[toolId] ?? 'audio-inspector')
            : BETTER[group]?.[kind];
    return tool && tool !== toolId ? { tool } : undefined;
}

export const fileHelp = (toolId: string, input: unknown) => {
    const [file] = filesIn(input);
    return file && betterFor(toolId, findTool(toolId)?.group.id ?? '', file.name);
};

console.assert(
    betterFor('image-cropper', 'images', 'a.pdf')?.tool === 'pdf-to-images' &&
        betterFor('trim-video', 'media', 'a.mp3')?.tool === 'audio-trimmer' &&
        betterFor('compress-pdf', 'pdf', 'a.png')?.tool === 'images-to-pdf' &&
        textHelp('a.pdf')?.tool === 'pdf-to-text' &&
        betterFor('encrypt-file', 'security', 'a.pdf') === undefined &&
        betterFor('image-cropper', 'images', 'a.png') === undefined &&
        betterFor('pdf-to-images', 'images', 'a.pdf') === undefined,
    'a file of another kind leads to a tool that takes it',
);

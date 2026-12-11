import type { Action } from '@/features/ai/file-commands/actions';
import { acceptsFile } from '@/features/ai/file-commands/actions';
import type { Args } from '@/features/ai/file-commands/settings';
import { readPicture } from '@/features/image/image';
import { runImageJob } from '@/features/image/image-jobs';
import {
    AI_ACTIONS,
    type Effect,
    imageDefaults,
    imageWorkflowSlug,
    isImageWorkflow,
    safeControls,
    type ImageWorkflow,
} from '@/features/image/image-workflows';
import { inspectPdf } from '@/features/pdf/pdf-inspection';
import { checkModel, onDevice, useModels } from '@/features/ai/models';
import { pdfToMarkdown } from '@/features/pdf/pdf-markdown';
import { processPdfPages } from '@/features/pdf/pdf-page-operations';
import { PDF_PRIVACY_TASKS, type PdfPrivacyTask } from '@/features/pdf/pdf-privacy';
import {
    defaultsForPdf,
    EDIT_PDF,
    INSPECT_PDF,
    isPdfWorkflow,
    pdfWorkflowSlug,
    READ_PDF,
    sanitizeSettings,
    type PdfWorkflow,
} from '@/features/pdf/pdf-workflows';
import { runPdfPrivacy } from '@/features/security/components/local-file-page';
import {
    exportSocialImage,
    imageDefaults as socialDefaults,
    SOCIAL_FITS,
    type SocialImageOptions,
    socialImageLayout,
} from '@/features/social/image';
import {
    isSocialTask,
    PRESET_IDS,
    SOCIAL_PRESETS,
    socialSlug,
    type SocialImageSlug,
} from '@/features/social/specs';

/** What a step leaves behind: files to pass on or download, and any text it reports. */
export interface Output {
    summary: string;
    files: File[];
    text?: string;
    /** Ran fine but found nothing to work on (e.g. no embedded images). */
    empty?: boolean;
    /** PDF pages that are scans without text, left unread (the OCR model isn't here). */
    scans?: number;
}

/**
 * Pages whose work needs the page itself: drawing an area, a camera, an editor, a viewer, or a
 * model download the person agrees to there. The chat opens these in their tool instead.
 */
const PAGE_ONLY_IMAGE: readonly ImageWorkflow[] = [
    'webcam',
    'viewer',
    'crop',
    'pixelate-region',
    'photo-editor',
    'screenshot-studio',
    ...(Object.keys(AI_ACTIONS) as ImageWorkflow[]),
];
const PAGE_ONLY_PDF: readonly PdfWorkflow[] = [
    ...EDIT_PDF,
    ...READ_PDF,
    'word-to-pdf',
    'powerpoint-to-pdf',
    'html-to-pdf',
    'excel-to-pdf',
    'word-to-markdown',
];

type PdfPasswordTask = Exclude<PdfPrivacyTask, 'pdf-metadata'>;
/** The password tasks; Remove metadata (also a privacy task) has its own step below. */
const isPdfPassword = (task: string): task is PdfPasswordTask =>
    task !== 'pdf-metadata' && (PDF_PRIVACY_TASKS as readonly string[]).includes(task);
const PASSWORD_DONE: Record<PdfPasswordTask, string> = {
    'pdf-protect': 'Protected: the PDF asks for its password when opened',
    'pdf-unlock': 'Unlocked: no password or restrictions',
    'pdf-change-password': 'Password changed',
    'pdf-restrict': 'Permissions restricted',
};

/**
 * A PDF's scanned pages (no text layer). With the OCR model on this device the chat reads them,
 * and returns every page as text; without it, it only counts them: the download is the person's
 * choice on PDF to text, where its size and license are shown.
 */
async function readScans(pdf: File, signal: AbortSignal) {
    const { extractPdfTextPages, readScannedPages } =
        await import('@/features/text-files/file-text');
    const pages = await extractPdfTextPages(pdf, undefined, signal);
    const scans = pages.filter((page) => !page).length;
    await checkModel('ocria');
    if (!scans || !onDevice(useModels.getState().models.ocria.status)) return { scans };
    const all = await readScannedPages(pdf, pages, () => {}, signal);
    const text = all.filter(Boolean).join('\n\n');
    const stem = pdf.name.replace(/\.[^.]+$/, '') || 'document';
    return {
        scans: 0,
        summary: `${pages.length} ${pages.length === 1 ? 'page' : 'pages'}: ${scans} read from scans on this device`,
        text,
        files: [new File([text + '\n'], stem + '.txt', { type: 'text/plain' })],
    };
}

/** Can the chat run this action itself? */
export function runsInChat(action: Action) {
    const { task } = action;
    if (action.tool) return !action.tool.pageOnly;
    if (isPdfPassword(task)) return true;
    if (isSocialTask(task)) return true;
    if (isImageWorkflow(task)) return !PAGE_ONLY_IMAGE.includes(imageWorkflowSlug(task));
    if (isPdfWorkflow(task)) return !PAGE_ONLY_PDF.includes(pdfWorkflowSlug(task));
    return task === 'pdf-metadata';
}

/** Run one action on files with the settings read from the request, through the page's own engine. */
export async function runAction(
    action: Action,
    files: File[],
    settings: Args,
    signal: AbortSignal,
): Promise<Output> {
    const { task } = action;
    if (isImageWorkflow(task)) {
        const slug = imageWorkflowSlug(task);
        const values = {
            ...imageDefaults(slug, settings.effect as Effect | undefined),
            ...settings,
        };
        const job = await runImageJob(slug, files, safeControls(slug, values), [], signal, '');
        return {
            // One file: its size change belongs with the summary, not in a report to copy
            summary: job.details?.length === 1 ? `${job.summary}: ${job.details[0]}` : job.summary,
            files: job.file ? [job.file] : [],
            text:
                job.report ??
                job.empty ??
                (job.details && job.details.length > 1 ? job.details.join('\n') : undefined),
            empty: Boolean(job.empty),
        };
    }
    if (isPdfPassword(task)) {
        const value = (key: string) => String(settings[key] ?? action.defaults[key] ?? '');
        const file = await runPdfPrivacy(
            task,
            files[0],
            {
                currentPassword: value('currentPassword'),
                newPassword: value('newPassword'),
                ownerPassword: value('ownerPassword'),
                copy: value('copy') !== 'Off',
                edit: value('edit') !== 'Off',
                print: value('print') !== 'Off',
            },
            signal,
        );
        return { summary: PASSWORD_DONE[task], files: [file] };
    }
    if (isPdfWorkflow(task)) {
        const slug = pdfWorkflowSlug(task);
        const input = sanitizeSettings(slug, { ...defaultsForPdf(slug), ...settings });
        const stamp = files.find((file) => file.type.startsWith('image/'));
        const pdfs = files.filter((file) => file !== stamp);
        if (slug === 'watermark' && input.kind === 'Image' && !stamp)
            throw new Error('Attach the image to stamp together with the PDF, then ask again.');
        if (slug === 'to-markdown') {
            const read = await readScans(pdfs[0], signal);
            if (read.text !== undefined) return { ...read, text: read.text };
            const output = await pdfToMarkdown(pdfs[0], '', signal);
            return {
                summary:
                    read.scans && !output.empty
                        ? `${output.summary}; ${read.scans} scanned ${read.scans === 1 ? 'page has' : 'pages have'} no text yet`
                        : output.summary,
                files: output.files ?? [],
                text: output.text,
                empty: output.empty,
                scans: read.scans,
            };
        }
        const output =
            INSPECT_PDF.includes(slug) || slug === 'to-html'
                ? await inspectPdf(slug, pdfs[0], '', signal)
                : await processPdfPages(
                      slug,
                      slug === 'images-to-pdf' ? files : pdfs,
                      input,
                      '',
                      signal,
                      stamp,
                  );
        return {
            summary: output.summary,
            files: output.files ?? [],
            text: output.text ?? output.rows?.map((row) => `${row.label}: ${row.value}`).join('\n'),
            empty: output.empty,
        };
    }
    if (task === 'pdf-metadata') {
        const [pdf] = files;
        const { processPdfPrivacy } = await import('@/features/pdf/pdf-privacy');
        const options = {
            currentPassword: '',
            newPassword: '',
            ownerPassword: '',
            copy: true,
            edit: true,
            print: true,
        };
        const bytes = await processPdfPrivacy(
            task,
            new Uint8Array(await pdf.arrayBuffer()),
            options,
        );
        signal.throwIfAborted();
        // The page's own file name: <name>-remove-metadata.pdf
        const name = pdf.name.replace(/\.pdf$/i, '') + '-remove-metadata.pdf';
        return {
            summary: 'Metadata removed',
            files: [new File([Uint8Array.from(bytes)], name, { type: 'application/pdf' })],
        };
    }
    if (isSocialTask(task))
        return socialSize(socialSlug(task) as SocialImageSlug, files[0], settings);
    throw new Error('This action runs in its own tool.');
}

/**
 * A photo at a platform's size, as the social page exports it with its defaults: the resizer's
 * drawing (photo on the page's background, no headline or darkening overlay, no guides).
 */
async function socialSize(slug: SocialImageSlug, file: File, settings: Args): Promise<Output> {
    const defaults = socialDefaults(slug);
    const options: SocialImageOptions = {
        ...defaults,
        preset:
            PRESET_IDS.find((id) => SOCIAL_PRESETS[id].label === settings.preset) ??
            defaults.preset,
        fit: SOCIAL_FITS.find((fit) => fit === String(settings.fit).toLowerCase()) ?? defaults.fit,
    };
    const picture = await readPicture(file);
    try {
        const layout = socialImageLayout('image-resizer', options, picture);
        const blob = await exportSocialImage(
            'image-resizer',
            layout,
            options,
            picture,
            'image/png',
        );
        const preset = SOCIAL_PRESETS[options.preset];
        return {
            summary: `${preset.label} · ${layout.width} × ${layout.height}`,
            files: [
                new File([blob], `${picture.name}-${options.preset}.png`, { type: 'image/png' }),
            ],
        };
    } finally {
        picture.bitmap.close();
        URL.revokeObjectURL(picture.url);
    }
}

/**
 * Run the steps in turn, each on the previous step's files. Stops with a clear error when a
 * step's result is something the next step can't take (a report, a ZIP).
 */
export async function runSteps(
    steps: { action: Action; settings: Args }[],
    files: File[],
    signal: AbortSignal,
    onStep?: (index: number) => void,
) {
    let input = files;
    let last: Output | undefined;
    for (const [index, { action, settings }] of steps.entries()) {
        onStep?.(index);
        if (index > 0) {
            input = last!.files.filter((file) => acceptsFile(action, file));
            if (!input.length)
                throw new Error(
                    `Step ${index} gave ${last!.files.length ? 'a file' : 'no file'} the next step can’t open.`,
                );
        }
        last = await runAction(action, input, settings, signal);
        signal.throwIfAborted();
    }
    return last!;
}

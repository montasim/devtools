/**
 * The image and PDF actions file chat can pick, read from the tools' own setting definitions
 * (imageFields, PDF_FIELDS): no setting here that the pages don't have. The names and schemas
 * are tool-calling style, so the model bench (src/dev/model-bench) can offer them to LLMs too.
 */
import type { ToolMeta } from '@/features/ai/tool-commands/tool-actions';
import type { Field } from '@/features/design/specs';
import type { TaskId } from '@/features/json/tasks/registry';
import {
    AI_ACTIONS,
    IMAGE_WORKFLOWS,
    imageAccept,
    imageDefaults,
    imageFields,
    imageSpec,
    type ImageWorkflow,
} from '@/features/image/image-workflows';
import {
    defaultsForPdf,
    labelForPdf,
    PDF_FIELDS,
    PDF_SEARCH_ALIASES,
    pdfAccept,
    PDF_WORKFLOW_TASKS,
    pdfWorkflowSlug,
} from '@/features/pdf/pdf-workflows';
import { SOCIAL_FITS } from '@/features/social/image';
import { PRESET_IDS, SOCIAL_PRESETS, type PresetId } from '@/features/social/specs';

export interface Param {
    type: 'number' | 'string';
    description: string;
    enum?: readonly string[];
    minimum?: number;
    maximum?: number;
}
export interface Action {
    /** Function name the model calls, e.g. image_rotate. */
    name: string;
    /** The registry task it runs, e.g. image-workflow-rotate. */
    task: TaskId;
    /** The files it takes, as an input's accept list. */
    accept: string;
    description: string;
    parameters: { type: 'object'; properties: Record<string, Param>; required: string[] };
    defaults: Record<string, string | number>;
    /** How the chat names it, when not by its page task's label (tool tasks: "Base64 · Encode"). */
    label?: string;
    /** A tool task run through its REST endpoint (tool-commands/tool-actions.ts). */
    tool?: ToolMeta;
    /** Settings holding a password: kept in memory only, saved as "[hidden]". */
    secretKeys?: readonly string[];
    /** Settings it can't run without: the card asks for them before Run. */
    required?: readonly string[];
    /** Its settings can be changed on the chat's card (tool tasks always can). */
    editable?: boolean;
}

const param = (f: Field): Param =>
    f.kind === 'number'
        ? { type: 'number', description: f.label, minimum: f.min, maximum: f.max }
        : f.kind === 'choice'
          ? { type: 'string', description: f.label, enum: f.choices }
          : { type: 'string', description: f.kind === 'color' ? f.label + ' (hex)' : f.label };

// Labels alone are the clearest description; these add what a label leaves out.
const imageHints: Partial<Record<ImageWorkflow, string>> = {
    optimize: 'Shrink one image file (converts to WebP)',
    // Its defaults frame the image on a padded card with a shadow: not a plain rotate
    'batch-transform':
        'Put images on a framed card with padding and shadow, also rotated, mirrored or cropped',
    'batch-compress': 'Make images smaller by re-encoding at a lower quality',
    'batch-resize': 'Resize images to a width and height in pixels',
    'batch-convert': 'Convert images to PNG, JPEG, WebP or AVIF',
    'pixelate-region': 'Pixelate a drawn area, e.g. to hide a face or a name',
    effects: 'Apply one of the named image effects',
    filters: 'Apply a film-style look (Noir, Warm, Matte, Cool, Vintage, Punch)',
    'gif-maker': 'Make an animated GIF from several images',
    'gif-frames': 'Split an animated GIF into its frames',
    ico: 'Make a .ico favicon file',
    'app-icons': 'Make app icons in every size',
    viewer: 'View images',
    dimensions: 'Show an image’s width and height',
    'extract-images': 'Export the pictures embedded in a PDF',
    signature: 'Cut a handwritten signature out of a photo of paper',
    webcam: 'Take a photo with the camera',
};

const fieldsFor = (slug: ImageWorkflow) =>
    slug === 'effects' ? imageFields(slug).slice(0, 1) : imageFields(slug);

const imageActions: Action[] = IMAGE_WORKFLOWS.map((slug) => {
    const fields = fieldsFor(slug);
    const spec = imageSpec(slug);
    const ai = slug in AI_ACTIONS ? spec.description : undefined;
    const defaults = imageDefaults(slug);
    return {
        name: (slug === 'extract-images' ? 'pdf_' : 'image_') + slug.replaceAll('-', '_'),
        task: `image-workflow-${slug}`,
        accept: imageAccept(slug),
        description: [spec.label, ai ?? imageHints[slug]].filter(Boolean).join(': '),
        parameters: {
            type: 'object',
            properties: Object.fromEntries(fields.map((f) => [f.key, param(f)])),
            required: [],
        },
        defaults: Object.fromEntries(fields.map((f) => [f.key, defaults[f.key]])),
    };
});

const pdfHints: Partial<Record<string, string>> = {
    editor: 'Edit a PDF: arrange pages, fill forms, add marks',
    studio: 'Arrange pages from several PDFs and annotate them',
    'remove-range': 'Remove a range of pages',
    // Opposites: say which pages stay, so "keep only" and "delete" don't swap
    'extract-pages': 'Keep only the chosen pages, as a new PDF',
    'delete-pages': 'Delete the chosen pages and keep the rest',
    interleave: 'Combine a front-side scan and a back-side scan into one PDF',
    'n-up': 'Put several pages on each sheet',
    rasterize: 'Turn every page into an image',
    'flatten-form': 'Make form fields part of the page so they can’t be edited',
    screenshot: 'Capture an area of a PDF page as PNG',
    compare: 'Show the differences between two PDFs',
};

const pdfActions: Action[] = PDF_WORKFLOW_TASKS.map((task) => {
    const slug = pdfWorkflowSlug(task);
    const fields = PDF_FIELDS[slug] ?? [];
    const alias = PDF_SEARCH_ALIASES[slug];
    return {
        name: 'pdf_' + slug.replaceAll('-', '_'),
        task,
        accept: pdfAccept(slug),
        description: [labelForPdf(slug), pdfHints[slug] ?? (alias && 'also ' + alias)]
            .filter(Boolean)
            .join(': '),
        parameters: {
            type: 'object',
            properties: Object.fromEntries(fields.map((f) => [f.key, param(f)])),
            required: [],
        },
        defaults: defaultsForPdf(slug) as Record<string, string | number>,
    };
});

// PDF tasks with a page of their own (not a pdf-workflow), run through the same engine
const pdfPageActions: Action[] = [
    {
        name: 'pdf_remove_metadata',
        task: 'pdf-metadata',
        accept: '.pdf,application/pdf',
        description: 'Remove PDF metadata: delete the author, title, software and XMP properties',
        parameters: { type: 'object', properties: {}, required: [] },
        defaults: {},
    },
];

/** The PDF password tasks (the page's Local file engine): every password is a secret. */
const secret = (description: string): Param => ({ type: 'string', description });
const allow = (what: string): Param => ({
    type: 'string',
    description: 'Allow ' + what,
    enum: ['On', 'Off'],
});
const PERMISSIONS = { copy: allow('copying'), edit: allow('editing'), print: allow('printing') };
const CURRENT = { currentPassword: secret('Current PDF password') };
const passwordAction = (
    slug: string,
    description: string,
    properties: Record<string, Param>,
    required: string[],
    off = false,
): Action => ({
    name: 'pdf_' + slug.replaceAll('-', '_'),
    task: `pdf-${slug}` as TaskId,
    accept: '.pdf,application/pdf',
    description,
    parameters: { type: 'object', properties, required },
    defaults: Object.fromEntries(
        Object.keys(properties).map((k) => [k, k in PERMISSIONS ? (off ? 'Off' : 'On') : '']),
    ),
    secretKeys: Object.keys(properties).filter((k) => /password/i.test(k)),
    required,
});
const passwordActions: Action[] = [
    passwordAction(
        'protect',
        'Protect PDF: add a password that is asked for when the PDF is opened',
        {
            newPassword: secret('New open password'),
            ownerPassword: secret('Owner password (optional)'),
            ...PERMISSIONS,
            ...CURRENT,
        },
        ['newPassword'],
    ),
    passwordAction(
        'unlock',
        'Unlock PDF: remove the password, encryption and printing or copying restrictions',
        CURRENT,
        [],
    ),
    passwordAction(
        'change-password',
        'Change PDF password: replace the open password with a new one',
        {
            ...CURRENT,
            newPassword: secret('New open password'),
            ownerPassword: secret('Owner password (optional)'),
            ...PERMISSIONS,
        },
        ['currentPassword', 'newPassword'],
    ),
    passwordAction(
        'restrict',
        'Restrict PDF permissions: stop printing, copying or editing, with an owner password',
        { ownerPassword: secret('Owner password'), ...PERMISSIONS, ...CURRENT },
        ['ownerPassword'],
        true,
    ),
];

export const secretKeysOf = (action: Action) => action.tool?.secretKeys ?? action.secretKeys ?? [];
// The social size tasks: the page's preset at its default fit, run with the page's canvas code
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const PRESET_LABELS = PRESET_IDS.map((id) => SOCIAL_PRESETS[id].label);
const fitParam: Param = { type: 'string', description: 'Fit', enum: SOCIAL_FITS.map(capital) };
const SOCIAL_SIZES = [
    'instagram-post',
    'instagram-story',
    'x-post',
    'x-header',
    'linkedin-post',
    'linkedin-banner',
    'youtube-thumbnail',
    'youtube-banner',
    'open-graph',
] as const satisfies readonly PresetId[];
const socialActions: Action[] = [
    {
        name: 'image_social_image_resizer',
        task: 'social-image-resizer',
        accept: 'image/*,.svg',
        description: 'Social image resizer: Fit a photo to a social platform size preset',
        parameters: {
            type: 'object',
            properties: {
                preset: { type: 'string', description: 'Size preset', enum: PRESET_LABELS },
                fit: fitParam,
            },
            required: [],
        },
        defaults: { preset: SOCIAL_PRESETS['instagram-post'].label, fit: 'Cover' },
        editable: true,
    },
    ...SOCIAL_SIZES.map((id) => ({
        name: 'image_social_' + id.replaceAll('-', '_'),
        task: `social-${id}` as const,
        accept: 'image/*,.svg',
        description: `${SOCIAL_PRESETS[id].label}: Fit a photo to the ${SOCIAL_PRESETS[id].label} size`,
        parameters: { type: 'object' as const, properties: { fit: fitParam }, required: [] },
        defaults: { fit: 'Cover' },
        editable: true,
    })),
];

export const ACTIONS: readonly Action[] = [
    ...imageActions,
    ...pdfActions,
    ...pdfPageActions,
    ...passwordActions,
    ...socialActions,
];
export const ACTION_BY_NAME = new Map(ACTIONS.map((a) => [a.name, a]));

/** Does the action take this file? Same rule as a file input's accept list. */
export function acceptsFile(action: Action, file: Pick<File, 'name' | 'type'>) {
    const name = file.name.toLowerCase();
    const type = file.type.toLowerCase();
    return action.accept
        .split(',')
        .some((entry) =>
            entry.startsWith('.')
                ? name.endsWith(entry)
                : entry.endsWith('/*')
                  ? type.startsWith(entry.slice(0, -1))
                  : type === entry,
        );
}

/** What MiniLM reads for the shortlist: the same words a person sees. */
export const shortlistText = (a: Action) =>
    `${a.description} (${a.name.startsWith('pdf_') ? 'PDF' : 'image'})`;

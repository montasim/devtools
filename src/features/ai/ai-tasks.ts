import type { TaskId } from '@/features/json/tasks/registry';

import type { ModelId } from './models';

/** The search model, kept apart from the catalogue in models.ts. */
export type AiModel = ModelId | 'search';

interface AiUse {
    /** The name in the AI tools collection. */
    name: string;
    /** What the AI does on that page, for its card. */
    use: string;
    model: AiModel;
}

/**
 * Every page where an on-device model does something: the AI badge, the AI tools collection and
 * Settings → "Used in" all read this list.
 */
export const AI_USES = {
    'image-workflow-cutout': {
        name: 'Remove Background',
        use: 'Cut a person out of a photo onto a transparent background.',
        model: 'cutout',
    },
    'social-profile-picture': {
        name: 'Profile Picture Cut-out',
        use: 'Remove the photo’s background and put a color or gradient behind you.',
        model: 'cutout',
    },
    'social-youtube-thumbnail': {
        name: 'Thumbnail with Cut-out',
        use: 'Cut the subject out of a photo for a YouTube thumbnail.',
        model: 'cutout',
    },
    'social-image-maker': {
        name: 'Social Image with Cut-out',
        use: 'Cut the subject out of a photo for a social post image.',
        model: 'cutout',
    },
    'social-meme': {
        name: 'Meme with Cut-out',
        use: 'Remove a photo’s background before adding meme text.',
        model: 'cutout',
    },
    'social-caption-image': {
        name: 'Caption Image with Cut-out',
        use: 'Remove a photo’s background before adding a caption.',
        model: 'cutout',
    },
    'image-workflow-portrait-blur': {
        name: 'Portrait Background Blur',
        use: 'Blur what is behind the subject, like a portrait lens.',
        model: 'depth',
    },
    'image-workflow-upscale': {
        name: 'Upscale Image 2×',
        use: 'Enlarge a small image with sharper detail than resizing.',
        model: 'upscale',
    },
    'image-workflow-ocr': {
        name: 'Image to Text',
        use: 'Read the English text in a photo or screenshot.',
        model: 'ocr',
    },
    'pdf-to-text': {
        name: 'Scanned PDF to Text',
        use: 'Read scanned pages that have no text layer.',
        model: 'ocria',
    },
    'image-redact': {
        name: 'Blur Faces in a Photo',
        use: 'Find every face and blur it in one click.',
        model: 'face',
    },
    'pdf-redact': {
        name: 'Cover Faces in a PDF',
        use: 'Find the faces on every page and cover them.',
        model: 'face',
    },
    'media-workflow-transcribe': {
        name: 'Speech to Text',
        use: 'Turn speech in audio or video into text and SRT subtitles.',
        model: 'speech',
    },
    'text-meaning-group': {
        name: 'Group Lines by Meaning',
        use: 'Sort feedback or keywords into groups that say similar things.',
        model: 'search',
    },
    'text-meaning-similar': {
        name: 'Find Similar Lines',
        use: 'Find lines that say the same thing in different words.',
        model: 'search',
    },
    'text-meaning-phrases': {
        name: 'Key Phrases',
        use: 'Pick the phrases that best say what a text is about.',
        model: 'search',
    },
    'text-translate': {
        name: 'Translate',
        use: 'Translate text with the browser’s built-in translator, or this model when it can’t.',
        model: 'translate',
    },
} satisfies Partial<Record<TaskId, AiUse>>;

export type AiTask = keyof typeof AI_USES;
export const AI_TASK_IDS = Object.keys(AI_USES) as AiTask[];
export const isAiTask = (task: string | undefined): task is AiTask =>
    !!task && Object.hasOwn(AI_USES, task);
export const aiUsesOf = (model: AiModel) => AI_TASK_IDS.filter((t) => AI_USES[t].model === model);

import {
    Camera01Icon,
    Clock01Icon,
    CodeIcon,
    CropIcon,
    CursorTextIcon,
    DatabaseIcon,
    File01Icon,
    FileAttachmentIcon,
    Image01Icon,
    Note01Icon,
    PaintBoardIcon,
    PlayListIcon,
    Rotate01Icon,
    SparklesIcon,
    Share08Icon,
    Shield01Icon,
} from '@hugeicons/core-free-icons';
import type { IconSvgElement } from '@hugeicons/react';

import { TASKS, TOOLS, type TaskId, type ToolId } from '@/features/json/tasks/registry';

import { AI_USES, isAiTask } from '@/features/ai/ai-tasks';

import { COLLECTION_ENTRIES } from './collection-entries';

export const COLLECTIONS = {
    images: {
        label: 'Images',
        title: 'Image tools',
        icon: Image01Icon,
        description: 'Edit, convert, optimize, and batch-process images.',
    },
    pdf: {
        label: 'PDF',
        title: 'PDF tools',
        icon: File01Icon,
        description: 'Edit, organize, convert, and inspect PDF documents.',
    },
    data: {
        label: 'Data',
        title: 'Data tools',
        icon: DatabaseIcon,
        description: 'Format, query, convert, and explore structured data.',
    },
    developer: {
        label: 'Developer',
        title: 'Developer tools',
        icon: CodeIcon,
        description: 'Write, inspect, and debug code, web requests, and developer files.',
    },
    text: {
        label: 'Text',
        title: 'Text tools',
        icon: CursorTextIcon,
        description: 'Edit, compare, count, and transform text and documents.',
    },
    design: {
        label: 'Design',
        title: 'Design tools',
        icon: PaintBoardIcon,
        description: 'Work with colors, CSS, dimensions, and design assets.',
    },
    files: {
        label: 'Files',
        title: 'File tools',
        icon: FileAttachmentIcon,
        description: 'Inspect, compare, rename, and archive files.',
    },
    utilities: {
        label: 'Utilities',
        title: 'Utilities',
        icon: Clock01Icon,
        description: 'Convert units, calculate values, and work with dates and time.',
    },
    business: {
        label: 'Business',
        title: 'Business tools',
        icon: Note01Icon,
        description: 'Create documents, calculate business metrics, and prepare assets to share.',
    },
    social: {
        label: 'Social',
        title: 'Social tools',
        icon: Share08Icon,
        description: 'Prepare images, captions, and links for sharing.',
    },
    security: {
        label: 'Security',
        title: 'Security tools',
        icon: Shield01Icon,
        description: 'Check hashes, generate credentials, and inspect sensitive data.',
    },
    media: {
        label: 'Media',
        title: 'Media tools',
        icon: PlayListIcon,
        description: 'Inspect, edit, and convert audio and video.',
    },
    // Last, so a task still belongs to its own category; the sidebar and Home show it first
    ai: {
        label: 'AI tools',
        title: 'AI tools',
        icon: SparklesIcon,
        description:
            'Tools with an AI model that runs on this device. Your files and text never leave it.',
    },
} as const;

export type CollectionId = keyof typeof COLLECTIONS;
export const COLLECTION_IDS = Object.keys(COLLECTIONS) as CollectionId[];

/** A task's own category: every collection except the cross-cutting AI one. */
export type HomeCollection = Exclude<CollectionId, 'ai'>;
const primaryEntry = new Map<TaskId, { category: HomeCollection; name: string }>();
const primaryCategory = new Map<ToolId, HomeCollection>();
for (const category of COLLECTION_IDS) {
    if (category === 'ai') continue;
    for (const [task, name] of COLLECTION_ENTRIES[category]) {
        const tool = TASKS[task].tool;
        // In the PDF workspace, this is the page organizer; in Images it is an export shortcut.
        if (!primaryEntry.has(task) || (task === 'pdf-pages' && category === 'pdf'))
            primaryEntry.set(task, { category, name });
        if (!primaryCategory.has(tool) || (tool === 'pdf' && category === 'pdf'))
            primaryCategory.set(tool, category);
    }
}

export function collectionArtworkEntry(task: TaskId) {
    const definition = TASKS[task];
    return (
        primaryEntry.get(task) ?? {
            category: primaryCategory.get(definition.tool) ?? 'developer',
            name: `${TOOLS[definition.tool].name} ${definition.label}`,
        }
    );
}

export const isCollectionId = (id: string): id is CollectionId => Object.hasOwn(COLLECTIONS, id);
export const collectionCount = (id: CollectionId) => COLLECTION_ENTRIES[id].length;
export const collectionLink = (collection: CollectionId) => ({
    to: '/browse/$collection' as const,
    params: { collection },
});

const imageDescriptions: Partial<Record<TaskId, string>> = {
    'image-workflow-photo-editor': 'Crop, adjust, annotate, and layer photos.',
    'image-workflow-screenshot-studio': 'Frame screenshots with borders, backgrounds, and shadows.',
    'image-workflow-crop': 'Crop an image to a region or a fixed aspect ratio.',
    'image-workflow-rotate': 'Rotate or straighten a photo before exporting it.',
    'image-workflow-optimize': 'Optimize an image for the web and compare file sizes.',
};

const imageIcons: Partial<Record<TaskId, IconSvgElement>> = {
    'image-workflow-photo-editor': PaintBoardIcon,
    'image-workflow-screenshot-studio': Camera01Icon,
    'image-workflow-crop': CropIcon,
    'image-workflow-rotate': Rotate01Icon,
};

export function collectionTools(id: CollectionId) {
    return COLLECTION_ENTRIES[id].map(([task, name, ...aliases]) => ({
        task,
        name,
        aliases,
        description:
            (id === 'ai' && isAiTask(task) ? AI_USES[task].use : undefined) ??
            imageDescriptions[task] ??
            TASKS[task].description,
        icon: imageIcons[task] ?? TASKS[task].icon,
    }));
}

const featured = {
    images: ['image-workflow-photo-editor', 'image-workflow-screenshot-studio', 'image-compress'],
    pdf: ['pdf-workflow-images-to-pdf', 'pdf-workflow-editor', 'pdf-pages'],
    data: ['format', 'csv-format', 'stats-summary'],
    developer: ['regex-test', 'text-diff', 'api-request'],
    text: ['text-clean', 'md-preview', 'text-word-count'],
    design: ['color-picker', 'color-palette', 'design-gradient'],
    files: ['zip-extract', 'inspect-file', 'image-batch'],
    utilities: ['timestamp-convert', 'utility-scientific', 'utility-measure'],
    business: ['business-invoice', 'business-receipt', 'business-quote'],
    social: ['social-image-maker', 'social-image-resizer', 'social-utm'],
    security: ['password-generate', 'passphrase-generate', 'random-string'],
    media: [
        'media-workflow-audio-inspector',
        'media-workflow-waveform',
        'media-workflow-audio-trim',
    ],
    ai: ['image-workflow-cutout', 'media-workflow-transcribe', 'pdf-to-text'],
} satisfies Record<CollectionId, readonly (keyof typeof TASKS)[]>;

export function featuredTools(id: CollectionId, limit = 3) {
    const tools = collectionTools(id);
    const picks: readonly TaskId[] = featured[id];
    const selected = picks.flatMap((task) => tools.find((tool) => tool.task === task) ?? []);
    return [...selected, ...tools.filter((tool) => !picks.includes(tool.task))].slice(0, limit);
}

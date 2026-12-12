import {
    ArrowRight01Icon,
    Image01Icon,
    Mic01Icon,
    SparklesIcon,
    SquareLock02Icon,
    TextIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';

import type { TaskId } from '@/features/json/tasks/registry';
import { cn } from '@/lib/utils';

import { categoryArt, illustrationInk } from './category-art';
import { COLLECTIONS, collectionArtworkEntry, type CollectionId } from './collections';
import { ImageWorkflowPreview, imageWorkflowArtwork } from './image-workflow-art';
import { WorkflowPreview } from './workflow-preview';
import { workflowScene } from './workflow-scenes';

export const workflowPalettes = [
    'bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
    'bg-blue-50 text-blue-800 dark:bg-blue-950 dark:text-blue-300',
    'bg-violet-50 text-violet-800 dark:bg-violet-950 dark:text-violet-300',
    'bg-amber-50 text-amber-900 dark:bg-amber-950 dark:text-amber-200',
    'bg-teal-50 text-teal-800 dark:bg-teal-950 dark:text-teal-300',
    'bg-cyan-50 text-cyan-800 dark:bg-cyan-950 dark:text-cyan-300',
];

const heroPalette: Record<CollectionId, string> = {
    images: workflowPalettes[0],
    pdf: categoryArt['browse-pdf'].color,
    data: workflowPalettes[1],
    developer: workflowPalettes[2],
    text: workflowPalettes[3],
    design: workflowPalettes[4],
    files: workflowPalettes[5],
    utilities: workflowPalettes[0],
    business: workflowPalettes[3],
    social: workflowPalettes[1],
    security: workflowPalettes[2],
    media: categoryArt['browse-media'].color,
    ai: categoryArt['browse-ai'].color,
};

const sheet = 'rounded-lg border border-current/15 bg-white shadow-sm dark:bg-zinc-900';
const dots =
    'pointer-events-none absolute inset-0 bg-[radial-gradient(currentColor_0.7px,transparent_0.7px)] bg-[size:12px_12px] opacity-15 [mask-image:radial-gradient(ellipse_at_center,black,transparent_85%)]';

/** Photos, voice and documents flow into a model chip that stays on the device (the lock). */
function AiArt() {
    const input = cn(sheet, 'grid size-7 place-items-center text-violet-700 dark:text-violet-300');
    return (
        <div
            aria-hidden="true"
            className={cn('ak-art relative h-32 rounded-xl px-3 sm:px-5', heroPalette.ai)}
        >
            <div className={dots} />
            <div className="absolute right-[12%] bottom-1 left-[12%] h-2 rounded-[100%] bg-current opacity-10" />
            <div className="relative flex h-full items-center justify-center gap-1.5 pb-3">
                <div className="grid gap-1.5">
                    {[Image01Icon, Mic01Icon, TextIcon].map((icon, i) => (
                        <span
                            key={i}
                            className={cn(
                                input,
                                'ak-float',
                                i === 1 && 'ak-float-2 -translate-x-1.5',
                            )}
                        >
                            <HugeiconsIcon icon={icon} size={14} />
                        </span>
                    ))}
                </div>
                <svg viewBox="0 0 24 64" className="h-16 w-5 shrink-0 opacity-50" fill="none">
                    {[8, 32, 56].map((y) => (
                        <path
                            key={y}
                            d={`M0 ${y} C12 ${y} 12 32 24 32`}
                            stroke="currentColor"
                            strokeWidth="1.5"
                            strokeDasharray="3 3"
                            className="ak-trail"
                        />
                    ))}
                </svg>
                <div className="relative">
                    {/* the chip's pins */}
                    <div className="absolute -inset-y-1 inset-x-2.5 flex justify-between">
                        {[0, 1, 2].map((i) => (
                            <span key={i} className="w-1 rounded-full bg-current opacity-25" />
                        ))}
                    </div>
                    <div className="absolute -inset-x-1 inset-y-2.5 flex flex-col justify-between">
                        {[0, 1, 2].map((i) => (
                            <span key={i} className="h-1 rounded-full bg-current opacity-25" />
                        ))}
                    </div>
                    <div
                        className={cn(
                            sheet,
                            'relative grid size-14 place-items-center bg-violet-100 text-violet-700 dark:bg-violet-900 dark:text-violet-200',
                        )}
                    >
                        <HugeiconsIcon
                            icon={SparklesIcon}
                            size={26}
                            strokeWidth={1.5}
                            className="ak-key"
                        />
                    </div>
                    <span className="absolute -right-2 -bottom-2 grid size-5 place-items-center rounded-full bg-white text-violet-700 shadow-sm ring-1 ring-violet-200 dark:bg-zinc-900 dark:text-violet-300 dark:ring-violet-500/30">
                        <HugeiconsIcon icon={SquareLock02Icon} size={11} strokeWidth={2} />
                    </span>
                </div>
            </div>
        </div>
    );
}

export function CollectionArt({ id }: { id: CollectionId }) {
    if (id === 'ai') return <AiArt />;
    return (
        <div
            aria-hidden="true"
            className={cn('ak-art relative h-32 rounded-xl px-3 sm:px-5', heroPalette[id])}
        >
            <div className={dots} />
            <div className="absolute right-[12%] bottom-1 left-[12%] h-2 rounded-[100%] bg-current opacity-10" />
            <div
                className={cn(
                    'relative grid h-full grid-cols-[1fr_auto_1fr] items-center gap-2 pb-3',
                    illustrationInk,
                )}
            >
                <div className="ak-float relative h-[78px] min-w-0">
                    <div
                        className={cn(sheet, 'absolute inset-x-2 inset-y-0 -rotate-12 opacity-70')}
                    />
                    <div className={cn(sheet, 'absolute inset-0 grid rotate-3 place-items-center')}>
                        <span className="grid size-11 place-items-center rounded-lg bg-brand-50 dark:bg-brand-950">
                            <HugeiconsIcon
                                icon={COLLECTIONS[id].icon}
                                size={25}
                                strokeWidth={1.5}
                            />
                        </span>
                    </div>
                </div>
                <div className="flex items-center gap-0.5 opacity-60">
                    <span className="w-4 border-t border-dashed border-current sm:w-6" />
                    <HugeiconsIcon icon={ArrowRight01Icon} size={15} className="ak-float" />
                </div>
                <div className={cn(sheet, 'ak-float ak-float-2 grid grid-cols-2 gap-1.5 p-2')}>
                    {[
                        'bg-brand-50 dark:bg-brand-950',
                        'bg-brand-100 dark:bg-brand-900/70',
                        'bg-brand-100/70 dark:bg-brand-950/75',
                        'bg-brand-200/60 dark:bg-brand-900',
                    ].map((tint) => (
                        <span
                            key={tint}
                            className={cn(
                                'grid h-7 place-items-center rounded border border-current/10',
                                tint,
                            )}
                        >
                            <span className="ak-line h-1 w-1/2 rounded-full bg-current opacity-45" />
                        </span>
                    ))}
                </div>
            </div>
        </div>
    );
}

const workflowArtSizes = {
    featured: 'h-24 w-full',
    compact: 'h-16 w-20',
    thumbnail: 'cmd-tile h-10 w-14',
};

type WorkflowArtwork = { task: TaskId } & (
    { category: CollectionId; name: string } | { category?: never; name?: never }
);

export function WorkflowArt({
    icon,
    palette,
    size = 'featured',
    workflow,
}: {
    icon: IconSvgElement;
    palette: string;
    size?: keyof typeof workflowArtSizes;
    workflow?: WorkflowArtwork;
}) {
    // The AI collection draws each tool with its home category's artwork
    const entry =
        workflow &&
        (workflow.category && workflow.category !== 'ai'
            ? { category: workflow.category, name: workflow.name }
            : collectionArtworkEntry(workflow.task));
    const imageScene =
        workflow && entry && !(entry.category === 'pdf' && workflow.task === 'pdf-pages')
            ? imageWorkflowArtwork(workflow.task)
            : undefined;
    const scene =
        workflow && entry && !imageScene
            ? workflowScene(entry.category, workflow.task, entry.name)
            : undefined;

    return (
        <div
            aria-hidden="true"
            data-workflow-art
            data-group-tint
            className={cn(
                'relative isolate grid shrink-0 place-items-center overflow-hidden rounded-lg',
                workflowArtSizes[size],
                palette,
            )}
        >
            <div className={dots} />
            <div
                className={cn(
                    'grid size-full place-items-center motion-safe:transition-transform motion-safe:duration-200 motion-safe:group-hover:-translate-y-0.5 motion-safe:group-focus-within:-translate-y-0.5',
                    size === 'thumbnail' ? 'text-brand-600 dark:text-brand-300' : illustrationInk,
                )}
            >
                {imageScene || scene ? (
                    <div
                        className={cn(
                            'grid size-0 place-content-center',
                            size === 'compact' && 'scale-[0.68]',
                            size === 'thumbnail' && 'scale-[0.48]',
                        )}
                    >
                        {imageScene ? (
                            <ImageWorkflowPreview scene={imageScene} />
                        ) : (
                            scene && <WorkflowPreview scene={scene} icon={icon} />
                        )}
                    </div>
                ) : (
                    <span className={cn(sheet, 'grid size-7 place-items-center')}>
                        <HugeiconsIcon icon={icon} size={17} strokeWidth={1.6} />
                    </span>
                )}
            </div>
        </div>
    );
}

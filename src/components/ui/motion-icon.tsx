import {
    Add01Icon,
    ArrowDataTransferHorizontalIcon,
    ArrowDown01Icon,
    ArrowExpandIcon,
    ArrowReloadHorizontalIcon,
    ArrowShrink02Icon,
    ArrowShrinkIcon,
    ArrowTurnBackwardIcon,
    ArrowUp01Icon,
    ArrowUp02Icon,
    ArrowUpRight01Icon,
    Bookmark02Icon,
    BookOpen01Icon,
    Cancel01Icon,
    CancelCircleIcon,
    CheckmarkCircle02Icon,
    ClipboardIcon,
    CloudUploadIcon,
    Copy01Icon,
    Copy02Icon,
    Delete02Icon,
    Download04Icon,
    Edit02Icon,
    EraserIcon,
    Exchange01Icon,
    FavouriteIcon,
    FileEditIcon,
    FileUploadIcon,
    GlobalSearchIcon,
    HelpCircleIcon,
    HighlighterIcon,
    HistoryIcon,
    ImageDownload02Icon,
    ImageUploadIcon,
    InformationCircleIcon,
    LinkSquare02Icon,
    Loading03Icon,
    MagicWand01Icon,
    Maximize01Icon,
    Mic01Icon,
    Minimize01Icon,
    Moon02Icon,
    NextIcon,
    PanelRightIcon,
    PencilEdit01Icon,
    PencilEdit02Icon,
    PinIcon,
    PlayIcon,
    PlusSignIcon,
    PreviousIcon,
    RedoIcon,
    RefreshIcon,
    ReloadIcon,
    Rotate01Icon,
    RotateClockwiseIcon,
    RotateLeft01Icon,
    RotateRight01Icon,
    Search01Icon,
    SearchList01Icon,
    SentIcon,
    Settings02Icon,
    SettingsIcon,
    Share01Icon,
    Share08Icon,
    SparklesIcon,
    StarIcon,
    Sun03Icon,
    ThumbsDownIcon,
    ThumbsUpIcon,
    Tick02Icon,
    Undo02Icon,
    UndoIcon,
    Upload04Icon,
    VolumeHighIcon,
    VolumeLowIcon,
    ZoomInIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon as BaseIcon, type IconSvgElement } from '@hugeicons/react';
import type * as React from 'react';

import {
    ArrowLeft01Icon,
    ArrowLeft02Icon,
    ArrowRight01Icon,
    ArrowRight02Icon,
    SidebarLeft01Icon,
} from '@/lib/arrow-icons';

const MOTIONS: [string, IconSvgElement[]][] = [
    ['send', [SentIcon]],
    ['draw', [ArrowUp02Icon, Upload04Icon, CloudUploadIcon, FileUploadIcon, ImageUploadIcon]],
    ['draw', [Download04Icon, ImageDownload02Icon, Bookmark02Icon, PinIcon]],
    ['share', [Share08Icon, Share01Icon]],
    ['gear', [Settings02Icon, SettingsIcon]],
    ['sun', [Sun03Icon]],
    ['moon', [Moon02Icon]],
    ['pulse', [Mic01Icon, VolumeHighIcon, VolumeLowIcon]],
    ['draw', [Copy01Icon, Copy02Icon, ClipboardIcon]],
    ['trash', [Delete02Icon]],
    [
        'pop',
        [
            StarIcon,
            FavouriteIcon,
            ThumbsUpIcon,
            ThumbsDownIcon,
            SparklesIcon,
            PlayIcon,
            Tick02Icon,
            CheckmarkCircle02Icon,
        ],
    ],
    [
        'zoom',
        [
            Search01Icon,
            SearchList01Icon,
            GlobalSearchIcon,
            ZoomInIcon,
            ArrowExpandIcon,
            Maximize01Icon,
        ],
    ],
    ['shrink', [ArrowShrinkIcon, ArrowShrink02Icon, Minimize01Icon]],
    ['back', [UndoIcon, Undo02Icon, HistoryIcon, ArrowTurnBackwardIcon, RotateLeft01Icon]],
    [
        'turn',
        [
            RedoIcon,
            RefreshIcon,
            ReloadIcon,
            ArrowReloadHorizontalIcon,
            RotateRight01Icon,
            RotateClockwiseIcon,
            Rotate01Icon,
        ],
    ],
    ['draw', [ArrowRight01Icon, ArrowRight02Icon, NextIcon, PanelRightIcon]],
    ['draw', [ArrowLeft01Icon, ArrowLeft02Icon, PreviousIcon, SidebarLeft01Icon]],
    ['draw', [ArrowDown01Icon]],
    ['draw', [ArrowUp01Icon]],
    ['draw', [ArrowDataTransferHorizontalIcon, Exchange01Icon]],
    ['draw', [LinkSquare02Icon, ArrowUpRight01Icon]],
    ['quarter', [Add01Icon, PlusSignIcon, Cancel01Icon, CancelCircleIcon]],
    [
        'tilt',
        [
            HelpCircleIcon,
            InformationCircleIcon,
            BookOpen01Icon,
            PencilEdit01Icon,
            PencilEdit02Icon,
            Edit02Icon,
            FileEditIcon,
            MagicWand01Icon,
            EraserIcon,
            HighlighterIcon,
        ],
    ],
    ['still', [Loading03Icon]],
];

const MOTION = new Map(MOTIONS.flatMap(([motion, icons]) => icons.map((icon) => [icon, motion])));

const DRAWN = new WeakMap<IconSvgElement, IconSvgElement>();

function drawn(icon: IconSvgElement) {
    const known = DRAWN.get(icon);
    if (known) return known;
    const made: IconSvgElement = icon.map(([tag, attrs]) =>
        attrs.stroke === undefined ? [tag, attrs] : [tag, { ...attrs, pathLength: 1 }],
    );
    DRAWN.set(icon, made);
    return made;
}

function HugeiconsIcon({ icon, ...props }: React.ComponentProps<typeof BaseIcon>) {
    const motion = MOTION.get(icon) ?? 'draw';
    return (
        <BaseIcon data-motion={motion} icon={motion === 'draw' ? drawn(icon) : icon} {...props} />
    );
}

console.assert(
    drawn([
        ['path', { d: 'M0 0', stroke: 'currentColor' }],
        ['circle', { r: 1, fill: 'currentColor' }],
    ])
        .map(([, attrs]) => attrs.pathLength ?? 0)
        .join() === '1,0',
    'only stroked parts of an icon are redrawn',
);

export { HugeiconsIcon };
export type { HugeiconsIconProps, HugeiconsProps, IconSvgElement } from '@hugeicons/react';

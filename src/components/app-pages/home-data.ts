import {
    ArrowShrink02Icon,
    BinaryCodeIcon,
    BracesIcon,
    FileDiffIcon,
    Key01Icon,
    LockPasswordIcon,
    MergeIcon,
    QrCodeIcon,
    RegexIcon,
} from '@hugeicons/core-free-icons';

import {
    AI_COLLECTION,
    browseCount,
    byName,
    findGroup,
    findTool,
    GROUPS,
    showcaseTools,
    type ToolHit,
} from '@/lib/catalog';
import { ART_HUES, toolArt } from '@/lib/tool-art';

export const GROUP_HUES: Record<string, string> = {
    ai: '#7c5cff',
    images: '#e0569b',
    pdf: '#e5484d',
    media: '#f76b15',
    developer: '#3e63dd',
    data: '#12a594',
    text: '#8e4ec6',
    design: '#d6409f',
    social: '#0090ff',
    business: '#21804f',
    utilities: '#ab6400',
    files: '#5b6b7c',
    security: '#1f9d55',
};

const featured: Record<string, string> = {
    images: 'Photo Editor · Image Compressor · Screenshot Studio',
    pdf: 'PDF Editor · Images to PDF · PDF Studio',
    developer: 'Regex Tester · JWT Decoder · Text Diff',
    data: 'CSV Studio · JSON Studio · CSV Analyzer',
};

export function catalogGroup(id: string) {
    const group = findGroup(id);
    const hits: ToolHit[] =
        group?.sections.flatMap((section) =>
            section.tools.map((tool) => ({ tool, group, section })),
        ) ?? [];
    const names = featured[id]?.toLowerCase().split(' · ');
    const lead = names
        ? names.flatMap((name) => hits.filter((hit) => hit.tool.name.toLowerCase() === name))
        : showcaseTools(id)
              .slice(0, 3)
              .flatMap((tool) => hits.filter((hit) => hit.tool.id === tool));
    return {
        label: group?.label ?? id,
        count: group ? browseCount(group) : 0,
        lead,
    };
}

export function artFor(toolId: string) {
    const hit = findTool(toolId);
    return hit ? toolArt(hit.tool, hit.group.id, hit.section.name) : undefined;
}

export const LARGE_SCREEN = 1320;

export const largeScreenFor = (width: number) => (width >= LARGE_SCREEN ? 'desktop' : 'tablet');

export const wideGroups = (large: boolean) =>
    large ? ['images', 'text'] : ['images', 'pdf', 'text'];

export const EXPLORE_GROUPS = [...GROUPS, AI_COLLECTION]
    .sort((a, b) => byName(a.label, b.label))
    .map((group) => group.id);

export const TOOLKIT = [
    { icon: BracesIcon, hue: ART_HUES.amber, label: 'JSON', tool: 'json-studio' },
    { icon: RegexIcon, hue: ART_HUES.indigo, label: 'Regex', tool: 'regex-tester' },
    { icon: ArrowShrink02Icon, hue: ART_HUES.pink, label: 'Compress', tool: 'image-compressor' },
    { icon: LockPasswordIcon, hue: ART_HUES.green, label: 'Password', tool: 'password-generator' },
    { icon: MergeIcon, hue: ART_HUES.red, label: 'Merge', tool: 'merge-pdf' },
    { icon: Key01Icon, hue: ART_HUES.violet, label: 'JWT', tool: 'jwt-decoder' },
    { icon: FileDiffIcon, hue: ART_HUES.cyan, label: 'Diff', tool: 'text-diff' },
    { icon: BinaryCodeIcon, hue: ART_HUES.blue, label: 'Base64', tool: 'base64-encoder' },
    { icon: QrCodeIcon, hue: ART_HUES.slate, label: 'QR code', tool: 'qr-code-generator' },
];

export const STARTERS = [
    {
        group: 'images',
        tool: 'batch-compressor',
        title: 'Shrink photos for email',
        detail: 'Drop photos · pick a size · download a ZIP',
    },
    {
        group: 'pdf',
        tool: 'sign-pdf',
        title: 'Sign a PDF',
        detail: 'Open a PDF · draw or type a signature · place it',
    },
    {
        group: 'data',
        tool: 'json-studio',
        title: 'Clean up JSON',
        detail: 'Paste JSON · fix mistakes · copy it back',
    },
];

const hitsOf = (ids: string[]) => ids.map((id) => findTool(id)).filter((hit) => hit !== undefined);

const QUICK_IDS = [
    'photo-editor',
    'image-compressor',
    'image-converter',
    'pdf-editor',
    'merge-pdf',
    'sign-pdf',
    'json-studio',
    'csv-studio',
    'text-diff',
    'password-generator',
    'qr-code-generator',
    'invoice-generator',
];

const TASK_IDS = [
    'jpg-to-png',
    'png-to-jpg',
    'webp-to-jpg',
    'heic-to-jpg',
    'svg-to-png',
    'remove-background',
    'image-to-text',
    'pdf-to-word',
    'word-to-pdf',
    'pdf-to-jpg',
    'images-to-pdf',
    'compress-pdf',
    'unlock-pdf',
    'trim-video',
    'extract-audio-from-video',
    'csv-to-json',
    'yaml-to-json',
    'unix-timestamp',
];

export const QUICK_TOOLS = hitsOf(QUICK_IDS);

export const COMMON_TASKS = hitsOf(TASK_IDS);

export const GROUP_DETAILS: Record<string, string> = {
    ai: 'Models that run in your browser: cut out backgrounds, read text in pictures, translate and transcribe.',
    images: 'Edit, compress, resize and convert pictures, one at a time or in batches.',
    pdf: 'Edit, sign, merge, split, protect and convert PDF files.',
    media: 'Trim, convert, inspect and record video and audio.',
    developer: 'Test, encode, format and generate the pieces you need while you code.',
    data: 'Explore, clean, check and convert CSV, JSON and YAML.',
    text: 'Write, clean, count, compare and change text.',
    design: 'Pick colors, build CSS and check contrast and type.',
    social: 'Make images at each platform’s size and format posts.',
    business: 'Make invoices and receipts, and work out prices, margins and rates.',
    utilities: 'Convert units, work with dates and do everyday sums.',
    files: 'Pack, open, compare, rename and inspect files.',
    security: 'Make passwords and keys, and inspect certificates and tokens.',
};

export function showcaseHits(id: string) {
    const ids = [...catalogGroup(id).lead.map((hit) => hit.tool.id), ...showcaseTools(id)];
    return hitsOf([...new Set(ids)]).slice(0, 5);
}

console.assert(
    QUICK_TOOLS.length === QUICK_IDS.length && COMMON_TASKS.length === TASK_IDS.length,
    'every tool named on Home exists',
);
console.assert(
    EXPLORE_GROUPS.every((id) => GROUP_DETAILS[id] && showcaseHits(id).length === 5),
    'every group on Home has a line about it and five tools to show',
);

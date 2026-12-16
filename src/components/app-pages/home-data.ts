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

import { GROUPS, findTool, toolCount, type ToolHit } from '@/lib/catalog';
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
    const group = GROUPS.find((item) => item.id === id);
    const hits: ToolHit[] =
        group?.sections.flatMap((section) =>
            section.tools.map((tool) => ({ tool, group, section })),
        ) ?? [];
    const names = featured[id]?.toLowerCase().split(' · ');
    const lead = names
        ? names.flatMap((name) => hits.filter((hit) => hit.tool.name.toLowerCase() === name))
        : hits.slice(0, 3);
    return {
        label: group?.label ?? id,
        count: group ? toolCount(group) : 0,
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
    large ? ['images', 'pdf'] : ['images', 'pdf', 'developer'];

export const EXPLORE_GROUPS = [
    'images',
    'pdf',
    'developer',
    'data',
    'ai',
    'text',
    'design',
    'files',
    'utilities',
    'business',
    'social',
    'security',
    'media',
];

export const TOOLKIT = [
    { icon: BracesIcon, hue: ART_HUES.amber, label: 'JSON', tool: 'format' },
    { icon: RegexIcon, hue: ART_HUES.indigo, label: 'Regex', tool: 'regex-test' },
    { icon: ArrowShrink02Icon, hue: ART_HUES.pink, label: 'Compress', tool: 'image-compress' },
    { icon: LockPasswordIcon, hue: ART_HUES.green, label: 'Password', tool: 'password-generate' },
    { icon: MergeIcon, hue: ART_HUES.red, label: 'Merge', tool: 'pdf-workflow-merge' },
    { icon: Key01Icon, hue: ART_HUES.violet, label: 'JWT', tool: 'jwt-decode' },
    { icon: FileDiffIcon, hue: ART_HUES.cyan, label: 'Diff', tool: 'text-diff' },
    { icon: BinaryCodeIcon, hue: ART_HUES.blue, label: 'Base64', tool: 'b64-encode' },
    { icon: QrCodeIcon, hue: ART_HUES.slate, label: 'QR code', tool: 'qr-create' },
];

export const STARTERS = [
    {
        group: 'images',
        tool: 'image-workflow-batch-compress',
        title: 'Shrink photos for email',
        detail: 'Drop photos · pick a size · download a ZIP',
    },
    {
        group: 'pdf',
        tool: 'pdf-workflow-sign',
        title: 'Sign a PDF',
        detail: 'Open a PDF · draw or type a signature · place it',
    },
    {
        group: 'data',
        tool: 'format',
        title: 'Clean up JSON',
        detail: 'Paste JSON · fix mistakes · copy it back',
    },
];

export const RECENT_TOOLS = {
    photo: 'image-workflow-photo-editor',
    json: 'format',
    invoice: 'business-invoice',
    pdf: 'pdf-workflow-editor',
    palette: 'color-palette',
};

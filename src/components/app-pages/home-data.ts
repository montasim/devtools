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
    byName,
    findGroup,
    findTool,
    GROUPS,
    relatedTools,
    showcaseTools,
    toolCount,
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
        count:
            group && (id === 'business' || id === 'design' || id === 'media')
                ? toolCount(group) + relatedTools(id).length
                : group
                  ? toolCount(group)
                  : 0,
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

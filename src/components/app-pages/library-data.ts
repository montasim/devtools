import { dateLocale } from '@/lib/language';
import {
    BracesIcon,
    Image01Icon,
    Invoice01Icon,
    PaintBoardIcon,
    Pdf01Icon,
    Share08Icon,
    SourceCodeIcon,
    SquareLock02Icon,
} from '@hugeicons/core-free-icons';
import type { IconSvgElement } from '@hugeicons/react';

import { artFor } from '@/components/app-pages/home-data';
import { findToolByName } from '@/lib/catalog';
import { ART_HUES, toolArt } from '@/lib/tool-art';
import { TOOL_ICONS } from '@/lib/tool-icons';

export type Preview = 'code' | 'invoice' | 'photo' | 'pages' | 'palette';

export type LibraryItem = {
    title: string;
    tool: string;
    detail: string;
    day: string;
    time: string;
    size: string;
    kind: Preview;
    preview: string[];
    reopen?: {
        toolId: string;
        values: Record<string, string | number | boolean>;
        lines?: string[];
    };
    at?: number;
};

export const SAVED_ITEMS: LibraryItem[] = [
    {
        title: 'orders-api-response',
        tool: 'JSON formatter',
        detail: 'Checkout API response from staging, for the bug report',
        day: 'Today',
        time: '10:42',
        size: '4.1 KB',
        kind: 'code',
        preview: [
            '{',
            '  "orders": [',
            '    { "id": "A1", "total": 120 },',
            '    { "id": "A2", "total": 85.5 }',
            '  ]',
            '}',
        ],
    },
    {
        title: 'INV-0042 · Acme Ltd',
        tool: 'Invoice generator',
        detail: 'Total USD 1,587.00',
        day: 'Today',
        time: '09:15',
        size: '2.3 KB',
        kind: 'invoice',
        preview: ['INV-0042', 'Bill to: Acme Ltd', 'Total: USD 1,587.00'],
    },
    {
        title: 'Email validation',
        tool: 'Regex tester',
        detail: '^[\\w.+-]+@…',
        day: 'Yesterday',
        time: 'Yesterday',
        size: '0.4 KB',
        kind: 'code',
        preview: ['/^[\\w.+-]+@[\\w-]+\\.[\\w.]+$/'],
    },
    {
        title: 'Password hash, bcrypt',
        tool: 'Password hash',
        detail: 'Settings only, no password',
        day: 'Earlier this week',
        time: 'Mon',
        size: '0.1 KB',
        kind: 'code',
        preview: ['algorithm: bcrypt', 'cost: 12'],
    },
];

export const RECENT_ITEMS: LibraryItem[] = [
    {
        title: 'IMG_0160 · blurred and cropped',
        tool: 'Photo editor',
        detail: 'Blur 12 px, cropped to 4:3',
        day: 'Today',
        time: '2 h ago',
        size: '1.8 MB',
        kind: 'photo',
        preview: ['IMG_0160.jpg', 'blur: 12 px', 'crop: 4:3'],
    },
    {
        title: 'Checkout API response',
        tool: 'JSON formatter',
        detail: 'Formatted with 2 spaces, 6 lines',
        day: 'Yesterday',
        time: 'Yesterday',
        size: '4.1 KB',
        kind: 'code',
        preview: ['{', '  "orders": [', '    { "id": "A1", "total": 120 },', '  ]', '}'],
    },
    {
        title: 'INV-0042 · Acme Ltd',
        tool: 'Invoice generator',
        detail: 'Draft, total USD 1,587.00',
        day: 'Yesterday',
        time: 'Yesterday',
        size: '2.3 KB',
        kind: 'invoice',
        preview: ['INV-0042', 'Bill to: Acme Ltd', 'Total: USD 1,587.00'],
    },
    {
        title: 'Contract, signed',
        tool: 'PDF editor',
        detail: '3 pages, signature on page 3',
        day: 'Earlier this week',
        time: 'Mon',
        size: '212 KB',
        kind: 'pages',
        preview: ['contract.pdf', 'pages: 3', 'signed: page 3'],
    },
    {
        title: 'Spring launch palette',
        tool: 'Palette generator',
        detail: '#1f3a5f · #3e63dd · #8fb8ff · #f5b83d · #f76b15',
        day: 'Last week',
        time: '9 Dec',
        size: '0.2 KB',
        kind: 'palette',
        preview: ['#1f3a5f', '#3e63dd', '#8fb8ff', '#f5b83d', '#f76b15'],
    },
];

const TOOLS: Record<string, { id: string; icon: IconSvgElement }> = {
    'JSON formatter': { id: 'json-studio', icon: BracesIcon },
    'Invoice generator': { id: 'invoice-generator', icon: Invoice01Icon },
    'Regex tester': { id: 'regex-tester', icon: SourceCodeIcon },
    'Password hash': { id: 'hash-generator', icon: SquareLock02Icon },
    'Photo editor': { id: 'photo-editor', icon: Image01Icon },
    'PDF editor': { id: 'pdf-editor', icon: Pdf01Icon },
    'Palette generator': { id: 'palette-generator', icon: PaintBoardIcon },
    Share: { id: 'share-text', icon: Share08Icon },
};

export const toolIdOf = (tool: string) => TOOLS[tool]?.id ?? findToolByName(tool)?.tool.id;

export const iconFor = (tool: string) =>
    TOOLS[tool]?.icon ?? TOOL_ICONS[toolIdOf(tool) ?? ''] ?? Share08Icon;

const SHARE_ART = toolArt({ id: 'share-text', name: 'Share text' }, 'social', 'Composer');

export const artOf = (tool: string) =>
    tool === 'Share' ? SHARE_ART : artFor(toolIdOf(tool) ?? '');

export function dayOf(item: Pick<LibraryItem, 'day' | 'at'>, now = new Date()) {
    if (item.at === undefined) return item.day;
    const then = new Date(item.at);
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    if (item.at >= start) return 'Today';
    if (item.at >= start - 86_400_000) return 'Yesterday';
    return then.toLocaleDateString(dateLocale(), { day: 'numeric', month: 'short' });
}

console.assert(
    dayOf({ day: 'Today', at: new Date(2026, 0, 2, 9).getTime() }, new Date(2026, 0, 2, 20)) ===
        'Today' &&
        dayOf({ day: 'Today', at: new Date(2026, 0, 1, 23).getTime() }, new Date(2026, 0, 2, 1)) ===
            'Yesterday' &&
        dayOf({ day: 'Mon' }) === 'Mon',
    'an item’s day comes from when it was made',
);

export const hueFor = (tool: string) => artOf(tool)?.hue ?? ART_HUES.slate;

for (const tool of Object.keys(TOOLS)) {
    console.assert(artOf(tool) !== undefined, `${tool} is in the catalogue`);
}
for (const item of [...SAVED_ITEMS, ...RECENT_ITEMS]) {
    console.assert(item.tool in TOOLS, `${item.tool} opens a tool`);
}

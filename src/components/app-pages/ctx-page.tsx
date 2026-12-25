import {
    FileCodeIcon,
    ArrowDataTransferHorizontalIcon,
    Bookmark02Icon,
    ChatBotIcon,
    ClipboardIcon,
    CodeIcon,
    ColorPickerIcon,
    Copy01Icon,
    CropIcon,
    Download04Icon,
    EraserIcon,
    FileUploadIcon,
    GitCompareIcon,
    HelpCircleIcon,
    HierarchyIcon,
    Image01Icon,
    ImageDownload02Icon,
    Link01Icon,
    LinkSquare02Icon,
    Maximize01Icon,
    PaintBoardIcon,
    PinIcon,
    RulerIcon,
    ScanFaceIcon,
    Search01Icon,
    Share08Icon,
    SparklesIcon,
    SquareUnlock01Icon,
    StarIcon,
    Table01Icon,
    Undo02Icon,
    ViewOffIcon,
    ZoomInIcon,
} from '@hugeicons/core-free-icons';

import { useNavigate } from '@tanstack/react-router';

import { ToolBackdrop } from '@/components/app-pages/tool-backdrop';
import { AppShell } from '@/components/shell/app-shell';
import {
    ContextMenuPanel,
    ContextMenuSheet,
    PhotoStage,
    type ContextMenuEntry,
} from '@/components/ui/overlays';
import { FileChip, TaskBar, TaskTitle, WorkspaceFrame } from '@/components/ui/workspace';
import { ArrowRight02Icon } from '@/lib/arrow-icons';
import { downloadBlob, downloadText } from '@/lib/download';
import { toCsv, toYaml, type Json } from '@/lib/result-formats';
import { t } from '@/lib/language';

type Menu = {
    title: string;
    entries: ContextMenuEntry[];
    submenu?: ContextMenuEntry[];
    at: { left?: string; right?: string; top: string };
};

type Actions = {
    openTool: (id: string) => void;
    go: (path: '/share' | '/ai') => void;
    search: (query?: string) => void;
};

const RESULT: Json = {
    orders: [
        { id: 'A1', total: 120 },
        { id: 'A2', total: 85.5 },
    ],
};
const RESULT_TEXT = JSON.stringify(RESULT, null, 2);
const PICKED_COLOUR = '#3A6F5C';
const IMAGE_NAME = 'IMG_0160';

const RESULT_FILES = [
    {
        label: 'JSON (.json)',
        icon: FileCodeIcon,
        name: 'orders.json',
        type: 'application/json',
        text: () => RESULT_TEXT,
    },
    {
        label: 'Minified JSON (.min.json)',
        icon: FileCodeIcon,
        name: 'orders.min.json',
        type: 'application/json',
        text: () => JSON.stringify(RESULT),
    },
    {
        label: 'YAML (.yaml)',
        icon: FileCodeIcon,
        name: 'orders.yaml',
        type: 'application/yaml',
        text: () => toYaml(RESULT),
    },
    {
        label: 'CSV (.csv)',
        icon: Table01Icon,
        name: 'orders.csv',
        type: 'text/csv',
        text: () => toCsv(RESULT),
    },
    {
        label: 'Plain text (.txt)',
        icon: FileCodeIcon,
        name: 'orders.txt',
        type: 'text/plain',
        text: () => RESULT_TEXT,
    },
];

const IMAGE_FILES = [
    { label: 'PNG (.png)', type: 'image/png', shortcut: '⌘ ⇧ E' },
    { label: 'JPEG (.jpg)', type: 'image/jpeg' },
    { label: 'WebP (.webp)', type: 'image/webp' },
    { label: 'AVIF (.avif)', type: 'image/avif' },
];

const EXTENSIONS: Record<string, string> = {
    'image/png': 'png',
    'image/jpeg': 'jpg',
    'image/webp': 'webp',
    'image/avif': 'avif',
};

function copyText(text: string) {
    void navigator.clipboard.writeText(text);
}

function imageBlob(type: string): Promise<Blob | null> {
    const canvas = document.createElement('canvas');
    canvas.width = 1600;
    canvas.height = 1200;
    const context = canvas.getContext('2d');
    if (!context) return Promise.resolve(null);
    const gradient = context.createLinearGradient(0, 0, canvas.width, canvas.height);
    gradient.addColorStop(0, '#3a6f5c');
    gradient.addColorStop(0.6, '#c9b37e');
    gradient.addColorStop(1, '#6b4f2f');
    context.fillStyle = gradient;
    context.fillRect(0, 0, canvas.width, canvas.height);
    return new Promise((resolve) => canvas.toBlob(resolve, type, 0.92));
}

function downloadImage(type: string) {
    void imageBlob(type).then((blob) => {
        if (blob) downloadBlob(`${IMAGE_NAME}.${EXTENSIONS[blob.type] ?? 'png'}`, blob);
    });
}

function copyImage() {
    void imageBlob('image/png').then((blob) => {
        if (blob) void navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    });
}

function buildMenus(act: Actions): Record<string, Menu> {
    const tool = (id: string) => () => act.openTool(id);
    const assistants: ContextMenuEntry[] = [
        { icon: ChatBotIcon, label: 'Work with ChatGPT' },
        { icon: ChatBotIcon, label: 'Work with Claude' },
        { icon: ChatBotIcon, label: 'Work with Gemini' },
        'separator',
        { icon: SparklesIcon, label: 'Ask in the AI workspace', onSelect: () => act.go('/ai') },
    ];
    return {
        input: {
            title: 'Input area',
            at: { left: '22%', top: '110px' },
            entries: [
                { icon: ClipboardIcon, label: 'Paste', shortcut: '⌘ V' },
                { icon: FileUploadIcon, label: 'Open a file…', shortcut: '⌘ O' },
                { icon: Link01Icon, label: 'Load from a URL…' },
                'separator',
                { icon: ArrowDataTransferHorizontalIcon, label: 'Swap with the result' },
                { icon: EraserIcon, label: 'Clear the input' },
                'separator',
                { icon: SparklesIcon, label: 'Work with AI', submenu: true, active: true },
            ],
            submenu: assistants,
        },
        result: {
            title: 'Result area',
            at: { right: '300px', top: '100px' },
            entries: [
                {
                    icon: Copy01Icon,
                    label: 'Copy',
                    shortcut: '⌘ ⇧ C',
                    onSelect: () => copyText(RESULT_TEXT),
                },
                { icon: Copy01Icon, label: 'Copy as', submenu: true },
                {
                    icon: Download04Icon,
                    label: 'Download as',
                    submenu: true,
                    items: RESULT_FILES.map((file) => ({
                        icon: file.icon,
                        label: file.label,
                        onSelect: () => downloadText(file.name, file.text(), file.type),
                    })),
                },
                'separator',
                { icon: Bookmark02Icon, label: 'Save to Library…', shortcut: '⌘ S' },
                { icon: Share08Icon, label: 'Share a link…', onSelect: () => act.go('/share') },
                'separator',
                {
                    icon: ArrowRight02Icon,
                    label: 'Send to another tool',
                    submenu: true,
                    active: true,
                },
                {
                    icon: GitCompareIcon,
                    label: 'Compare with the input',
                    onSelect: tool('json-diff'),
                },
                'separator',
                { icon: SparklesIcon, label: 'Work with AI', submenu: true, items: assistants },
            ],
            submenu: [
                { heading: 'The result becomes its input' },
                { icon: Table01Icon, label: 'JSON to CSV', onSelect: tool('json-to-csv') },
                {
                    icon: HierarchyIcon,
                    label: 'JSON to schema',
                    onSelect: tool('json-schema-generator'),
                },
                { icon: GitCompareIcon, label: 'JSON diff', onSelect: tool('json-diff') },
                {
                    icon: CodeIcon,
                    label: 'JSON to TypeScript',
                    onSelect: tool('json-to-typescript'),
                },
                'separator',
                {
                    icon: Search01Icon,
                    label: 'Find a tool…',
                    shortcut: '⌘ K',
                    onSelect: () => act.search(),
                },
            ],
        },
        selection: {
            title: 'Selected text',
            at: { right: '240px', top: '150px' },
            entries: [
                { heading: '“eyJhbGciOi…” · 156 characters' },
                {
                    icon: SparklesIcon,
                    smart: 'Looks like a JWT',
                    detail: 'Decode it in the JWT decoder',
                    onSelect: tool('jwt-decoder'),
                },
                {
                    icon: Copy01Icon,
                    label: 'Copy',
                    shortcut: '⌘ C',
                    onSelect: () => copyText('eyJhbGciOi'),
                },
                {
                    icon: Search01Icon,
                    label: 'Search DevTools for it',
                    shortcut: '⌘ K',
                    onSelect: () => act.search('jwt'),
                },
                { icon: SquareUnlock01Icon, label: 'Decode as', submenu: true },
                {
                    icon: RulerIcon,
                    label: 'Count characters and words',
                    onSelect: tool('character-counter'),
                },
                'separator',
                {
                    icon: SparklesIcon,
                    label: 'Explain it with AI',
                    submenu: true,
                    items: assistants,
                },
            ],
        },
        canvas: {
            title: 'Image canvas',
            at: { left: '38%', top: '110px' },
            entries: [
                { icon: Undo02Icon, label: 'Undo', shortcut: '⌘ Z' },
                { icon: Copy01Icon, label: 'Copy image', shortcut: '⌘ C', onSelect: copyImage },
                { icon: ClipboardIcon, label: 'Paste as a layer', shortcut: '⌘ V' },
                'separator',
                {
                    icon: ColorPickerIcon,
                    label: 'Pick this color',
                    shortcut: PICKED_COLOUR,
                    onSelect: () => copyText(PICKED_COLOUR),
                },
                { icon: CropIcon, label: 'Crop to the selection' },
                { icon: ZoomInIcon, label: 'Fit to screen', shortcut: '⌘ 0' },
                'separator',
                { icon: ArrowRight02Icon, label: 'Send to', submenu: true, active: true },
                {
                    icon: Download04Icon,
                    label: 'Save image as…',
                    shortcut: '⌘ ⇧ E',
                    submenu: true,
                    items: IMAGE_FILES.map((file) => ({
                        icon: Image01Icon,
                        label: file.label,
                        shortcut: file.shortcut,
                        onSelect: () => downloadImage(file.type),
                    })),
                },
            ],
            submenu: [
                { heading: 'The edited image goes with it' },
                {
                    icon: ImageDownload02Icon,
                    label: 'Compress',
                    onSelect: tool('image-compressor'),
                },
                {
                    icon: ScanFaceIcon,
                    label: 'Remove the background',
                    onSelect: tool('remove-background'),
                },
                {
                    icon: Maximize01Icon,
                    label: 'Upscale 2×',
                    onSelect: tool('upscale-image'),
                },
                {
                    icon: PaintBoardIcon,
                    label: 'Extract colors',
                    onSelect: tool('image-color-extractor'),
                },
            ],
        },
        sidebar: {
            title: 'A tool in the sidebar',
            at: { left: '150px', top: '180px' },
            entries: [
                {
                    icon: LinkSquare02Icon,
                    label: 'Open in a new tab',
                    shortcut: '⌘ ↵',
                    onSelect: () => window.open('/tools/json-studio', '_blank', 'noopener'),
                },
                'separator',
                { icon: PinIcon, label: 'Pin to Your toolkit' },
                { icon: StarIcon, label: 'Add to Favorites' },
                'separator',
                {
                    icon: Link01Icon,
                    label: 'Copy link',
                    onSelect: () => copyText(`${window.location.origin}/tools/json-studio`),
                },
                { icon: HelpCircleIcon, label: 'Open its guide' },
                { icon: CodeIcon, label: 'Open its API' },
                'separator',
                { icon: ViewOffIcon, label: 'Hide from the sidebar' },
            ],
        },
    };
}

export default function CtxPage({ state }: { state: string }) {
    const navigate = useNavigate();
    const menuFor = (openSearch: (query?: string) => void) => {
        const menus = buildMenus({
            openTool: (id) => void navigate({ to: '/tools/$toolId', params: { toolId: id } }),
            go: (path) => void navigate({ to: path }),
            search: openSearch,
        });
        return menus[state] ?? menus.result;
    };
    return (
        <AppShell
            toolName="Right-click menus"
            page="Developer"

            overlay={(size, openSearch) => {
                const menu = menuFor(openSearch);
                return size === 'phone' ? (
                    <ContextMenuSheet
                        title={t('Long-press · {{a}}', { a: menu.title })}
                        entries={menu.entries}
                    />
                ) : (
                    <ContextMenuPanel
                        label={menu.title}
                        entries={menu.entries}
                        submenu={menu.submenu}
                        footer="Shift + right-click for the browser’s menu"
                        at={menu.at}
                    />
                );
            }}
        >
            {(size) =>
                state === 'canvas' ? (
                    <WorkspaceFrame>
                        <TaskBar>
                            <TaskTitle title="Photo editor" />
                            <FileChip name="IMG_0160.png" icon={Image01Icon} />
                        </TaskBar>
                        <PhotoStage label="IMG_0160.png" />
                    </WorkspaceFrame>
                ) : (
                    <ToolBackdrop size={size} />
                )
            }
        </AppShell>
    );
}

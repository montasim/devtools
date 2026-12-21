import {
    SparklesIcon,
    CropIcon,
    ImageUploadIcon,
    Image01Icon,
    RotateClockwiseIcon,
    ViewOffIcon,
    CenterFocusIcon,
    SlidersHorizontalIcon,
    TextFontIcon,
} from '@hugeicons/core-free-icons';
import { type IconSvgElement } from '@hugeicons/react';
import { useState } from 'react';
import { FILE_LIMITS } from '@/lib/file-limits';
import { StackedSquaresIcon } from '@/lib/icons';

import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { PHOTO_EDITOR_TOOLS } from '@/components/page-types/photo-editor-tools';
import { PhotoDetails } from '@/components/page-types/photo-details';
import { PhotoStatus } from '@/components/page-types/photo-status';
import { PhotoPreview } from '@/components/ui/media';
import { QrScannerPreview } from '@/components/ui/qr-scanner-preview';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { useOpenedFiles } from '@/hooks/use-opened-files';
import { Text } from '@/components/ui/typography';
import { BarSpacer, Canvas, StripTitle, ZoomControl } from '@/components/ui/workspace';
import { photoKind } from '@/lib/photo-look';
import { photoHistory, photoWork } from '@/lib/photo-result';
import type { HistorySeed } from '@/lib/tool-history';
import { settingsFor, type SettingField } from '@/lib/tool-settings';
import { SettingControl } from '@/components/ui/tool-settings';

const TOOLS: { label: string; icon: IconSvgElement; hint: string; fields: SettingField[] }[] = [
    {
        label: 'Crop',
        icon: CropIcon,
        hint: 'Drag the frame on the image to choose what stays',
        fields: [
            {
                key: 'ratio',
                l: 'Ratio',
                k: 'choice',
                i: '1:1',
                c: ['Original', '1:1', '4:5', '3:2', '4:3', '16:9', '9:16'],
            },
            { key: 'width', l: 'W', k: 'number', i: 1290 },
            { key: 'height', l: 'H', k: 'number', i: 1290 },
        ],
    },
    {
        label: 'Rotate',
        icon: RotateClockwiseIcon,
        hint: 'Type an angle, or flip the photo',
        fields: [
            { key: 'angle', l: 'Angle', k: 'number', i: 0, u: '°' },
            { key: 'flipX', l: 'Flip horizontally', k: 'switch', i: false },
            { key: 'flipY', l: 'Flip vertically', k: 'switch', i: false },
        ],
    },
    {
        label: 'Adjust',
        icon: SlidersHorizontalIcon,
        hint: '0 keeps the original',
        fields: [
            { key: 'brightness', l: 'Brightness', k: 'number', i: 0 },
            { key: 'contrast', l: 'Contrast', k: 'number', i: 0 },
            { key: 'saturation', l: 'Saturation', k: 'number', i: 0 },
        ],
    },
    {
        label: 'Overlay',
        icon: StackedSquaresIcon,
        hint: 'How much of the photo shows through',
        fields: [{ key: 'opacity', l: 'Opacity', k: 'number', i: 100, u: '%' }],
    },
    {
        label: 'Text',
        icon: TextFontIcon,
        hint: 'The text appears at the bottom of the photo',
        fields: [
            { key: 'text', l: 'Text', k: 'text', i: '' },
            { key: 'fontSize', l: 'Size', k: 'number', i: 36 },
        ],
    },
    {
        label: 'Redact',
        icon: ViewOffIcon,
        hint: 'Faces are found on this device',
        fields: [
            {
                key: 'redact',
                l: 'Faces',
                k: 'choice',
                i: 'Off',
                c: ['Off', 'Blur faces', 'Pixelate faces'],
            },
        ],
    },
    {
        label: 'Frame',
        icon: CenterFocusIcon,
        hint: 'Add space, a border and round corners',
        fields: [
            { key: 'padding', l: 'Padding', k: 'number', i: 0 },
            { key: 'background', l: 'Background', k: 'color', i: '#ffffff' },
            { key: 'border', l: 'Border', k: 'number', i: 0 },
            { key: 'borderColor', l: 'Border colour', k: 'color', i: '#ffffff' },
            { key: 'radius', l: 'Corners', k: 'number', i: 0 },
        ],
    },
    {
        label: 'AI',
        icon: SparklesIcon,
        hint: 'Runs on this device',
        fields: [
            {
                key: 'ai',
                l: 'Edit',
                k: 'choice',
                i: 'None',
                c: ['None', 'Auto enhance', 'Remove background'],
            },
        ],
    },
];

const FIELDS = TOOLS.flatMap((tool) => tool.fields);

const STATES: ToolStates = {
    drop: {
        icon: ImageUploadIcon,
        title: 'Drop an image to edit',
        detail: 'Crop, adjust, add text, blur faces and frame it. JPG, PNG, WebP or HEIC.',
        action: 'Choose image',
        limit: FILE_LIMITS.image,
    },
    work: {
        title: 'Finding faces',
        steps: [
            { label: 'Download the face model', seconds: 3.5, total: 2, unit: 'MB' },
            { label: 'Find faces', seconds: 2 },
            { label: 'Blur 3 faces', seconds: 1 },
        ],
    },
    error: {
        title: 'This file isn’t an image we can open',
        detail: 'IMG_0161.heic uses a format this browser can’t read. Save it as JPG or PNG, or open it in Image converter.',
        action: 'Choose another',
    },
    warning: {
        title: 'Very large image',
        detail: '8000 × 6000 px. Editing stays smooth; the export is capped at 24 megapixels.',
    },
};

const GENERIC_DROP = {
    title: 'Drop an image',
    detail: 'JPG, PNG, WebP or HEIC. It stays on this device.',
};

const HISTORY: HistorySeed[] = [
    { label: 'Open IMG_0160.png', kind: 'open', minutesAgo: 1470 },
    { label: 'Find faces · 1 blurred', kind: 'ai', minutesAgo: 1460 },
    { label: 'Brightness +12', kind: 'setting', minutesAgo: 18 },
    { label: 'Crop 1:1', kind: 'edit', minutesAgo: 4 },
];

export function PhotoEditorPage({ title = 'Photo editor', tasks, state }: PageTypeProps) {
    const [active, setActive] = useState(0);
    const tool = TOOLS[active] ?? TOOLS[0];
    const identity = useToolIdentity();
    const openedFiles = useOpenedFiles(identity?.id ?? '');
    const own = identity ? PHOTO_EDITOR_TOOLS[identity.id] : undefined;
    const settings = identity ? settingsFor(identity.id, identity.pageType) : undefined;
    const kind = identity ? photoKind(identity.id) : 'photo-editor';
    const drop = own?.drop ?? (settings ? GENERIC_DROP : undefined);
    const states: ToolStates = {
        ...STATES,
        drop: STATES.drop && drop ? { ...STATES.drop, ...drop } : STATES.drop,
        work: own?.work ?? (settings ? photoWork(title) : STATES.work),
    };
    return (
        <ToolWorkspace
            keepInspector
            history={own?.history ?? (settings ? photoHistory(title, settings.f) : HISTORY)}
            state={state}
            states={states}
            sheetTitle={tool?.label}
            fields={settings ? undefined : FIELDS}
            title={title}
            tasks={tasks ?? [{ label: 'Photo editor' }, { label: 'Resize' }, { label: 'Compress' }]}
            file={{
                name: 'IMG_0160.png',
                detail: '1290 × 2796 · 3.2 MB',
                icon: Image01Icon,
                onRemove: () => undefined,
            }}
            canUndo
            optionsRight={identity?.id === 'qr-code-scanner'}
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                items: [{ label: 'PNG' }, { label: 'JPEG' }, { label: 'WebP' }],
            }}
            rail={TOOLS.map((item, index) => ({
                label: item.label,
                icon: item.icon,
                active: index === active,
                onClick: () => setActive(index),
            }))}
            railLabel="Photo tools"
            options={
                <>
                    <StripTitle>{tool?.label}</StripTitle>
                    {tool?.fields.map((field) => (
                        <SettingControl key={field.key} field={field} place="strip" />
                    ))}
                </>
            }
            main={(size) => (
                <Canvas>
                    {identity?.id === 'qr-code-scanner' ? (
                        <QrScannerPreview file={openedFiles[0]} phone={size === 'phone'} />
                    ) : (
                        <PhotoPreview size={size} look={own?.look} kind={kind} />
                    )}
                </Canvas>
            )}
            status={
                <>
                    <ZoomControl />
                    <Text size="inherit" tone="muted" truncate>
                        {tool?.hint}
                    </Text>
                    <BarSpacer />
                    <PhotoStatus tool={own} kind={kind} />
                </>
            }
            inspectorLabel="Photo details"
            inspector={<PhotoDetails tool={own} kind={kind} />}
        />
    );
}

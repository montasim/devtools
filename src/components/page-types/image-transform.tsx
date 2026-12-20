import { CheckmarkCircle02Icon, Image01Icon, ImageUploadIcon } from '@hugeicons/core-free-icons';

import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { CodeSurface, CopyButton, Pane, PaneRow, StatusNote } from '@/components/ui/code';
import { ImageTextOutput } from '@/components/page-types/image-text-output';
import { ImageTextStatus } from '@/components/page-types/image-text-status';
import { FileImage, PhotoPreview } from '@/components/ui/media';
import { useOpenedFiles } from '@/hooks/use-opened-files';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { BarSpacer, Canvas } from '@/components/ui/workspace';
import { FILE_LIMITS } from '@/lib/file-limits';
import type { HistorySeed } from '@/lib/tool-history';
import { bytesText } from '@/lib/recording';
import { useChosenFiles } from '@/stores/chosen-files';
import { useStillPreview } from '@/hooks/use-still-preview';

const MODES = {
    ascii: {
        output: 'ASCII art',
        formats: [{ label: 'Text' }, { label: 'HTML' }, { label: 'PNG' }],
        work: 'Drawing characters',
    },
    base64: {
        output: 'Base64',
        formats: [{ label: 'Text' }, { label: 'CSS' }, { label: 'HTML' }],
        work: 'Encoding',
    },
};

const HISTORY: Record<keyof typeof MODES, HistorySeed[]> = {
    ascii: [
        { label: 'Open IMG_0160.png', kind: 'open', minutesAgo: 12 },
        { label: 'Columns 80', kind: 'setting', minutesAgo: 11 },
        { label: 'Copy ASCII art', kind: 'export', minutesAgo: 10 },
    ],
    base64: [
        { label: 'Open IMG_0160.png', kind: 'open', minutesAgo: 12 },
        { label: 'Encode as Base64', kind: 'run', minutesAgo: 11 },
        { label: 'Copy data URL', kind: 'export', minutesAgo: 10 },
    ],
};

export function ImageTransformPage({
    title = 'Image to ASCII art',
    state,
    mode = 'ascii',
}: PageTypeProps & { mode?: keyof typeof MODES }) {
    const chosen = MODES[mode];
    const identity = useToolIdentity();
    const toolId = identity?.id ?? 'image-to-ascii-art';
    const opened = useOpenedFiles(toolId)[0];
    const still = useStillPreview();
    const states: ToolStates = {
        drop: {
            icon: ImageUploadIcon,
            title: 'Drop an image',
            detail: `The ${chosen.output} result appears beside it. JPG, PNG, WebP or GIF; it stays on this device.`,
            action: 'Choose image',
            limit: toolId === 'image-to-base64' ? FILE_LIMITS.dataUrl : FILE_LIMITS.image,
        },
        work: {
            title: chosen.work,
            steps: [
                { label: 'Read the image', seconds: 0.8 },
                { label: chosen.work, seconds: 1.2 },
            ],
        },
        error: {
            title: 'This file isn’t an image we can open',
            detail: 'Save it as JPG or PNG and try again.',
            action: 'Choose another',
        },
        warning: {
            title: 'Large image',
            detail: 'The result is long. Copying it may be slow in some editors.',
        },
    };
    return (
        <ToolWorkspace
            history={HISTORY[mode]}
            state={opened || still ? state : 'empty'}
            states={states}
            title={title}
            tasks={[{ label: title }]}
            file={
                opened && {
                    name: opened.name,
                    detail: bytesText(opened.size),
                    icon: Image01Icon,
                    onRemove: () => useChosenFiles.getState().choose(toolId, []),
                }
            }
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                items: chosen.formats,
            }}
            main={(size) => (
                <PaneRow>
                    {size === 'phone' ? null : (
                        <Pane title="Image" titleSize="xs">
                            <Canvas align="center">
                                {opened && mode === 'ascii' ? (
                                    <FileImage
                                        file={opened}
                                        size={size === 'tablet' ? 'tablet' : 'desktop'}
                                    />
                                ) : (
                                    <PhotoPreview size={size === 'tablet' ? 'tablet' : 'desktop'} />
                                )}
                            </Canvas>
                        </Pane>
                    )}
                    <Pane title={chosen.output} titleSize="xs" actions={<CopyButton />}>
                        <CodeSurface>
                            <ImageTextOutput mode={mode} />
                        </CodeSurface>
                    </Pane>
                </PaneRow>
            )}
            status={
                <>
                    <StatusNote tone="success" icon={CheckmarkCircle02Icon}>
                        Converted
                    </StatusNote>
                    <BarSpacer />
                    <ImageTextStatus mode={mode} />
                </>
            }
        />
    );
}

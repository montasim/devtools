import { ImageUploadIcon, QrCodeIcon } from '@hugeicons/core-free-icons';

import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { ToolWorkspace } from '@/components/shell/tool-workspace';
import { QrScannerPreview } from '@/components/ui/qr-scanner-preview';
import { Text } from '@/components/ui/typography';
import { BarSpacer, Canvas } from '@/components/ui/workspace';
import { useOpenedFiles } from '@/hooks/use-opened-files';
import { downloadBlob } from '@/lib/download';
import { FILE_LIMITS } from '@/lib/file-limits';
import { byteLabel } from '@/lib/text-counts';
import { t } from '@/lib/language';

export function QrScannerPage({ title = 'QR code scanner', tasks, state }: PageTypeProps) {
    const [file] = useOpenedFiles('qr-code-scanner');
    return (
        <ToolWorkspace
            history={[{ label: 'Scan a QR image', kind: 'open', minutesAgo: 1 }]}
            state={state && state !== 'ready' ? state : file ? 'ready' : 'empty'}
            states={{
                drop: {
                    icon: ImageUploadIcon,
                    title: 'Drop a QR image',
                    detail: 'JPG, PNG or WebP. It stays on this device.',
                    action: 'Choose image',
                    limit: FILE_LIMITS.image,
                },
                work: {
                    title: 'Reading the QR code',
                    steps: [{ label: 'Read the image', seconds: 1 }],
                },
                error: { title: 'This image can’t be opened', detail: 'Choose another image.' },
                warning: { title: 'Check the image', detail: 'No QR code was found.' },
            }}
            title={title}
            tasks={tasks ?? [{ label: title }]}
            file={
                file
                    ? {
                          name: file.name,
                          detail: byteLabel(file.size),
                          icon: QrCodeIcon,
                          onRemove: () => undefined,
                      }
                    : undefined
            }
            exactFormats
            optionsRight
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                items: file
                    ? [{ label: 'Image', onSelect: () => downloadBlob(file.name, file) }]
                    : [],
            }}
            main={(size) => (
                <Canvas>
                    <QrScannerPreview file={file} phone={size === 'phone'} />
                </Canvas>
            )}
            status={
                <>
                    <BarSpacer />
                    <Text size="inherit" tone="muted">
                        {t('The image is read on this device')}
                    </Text>
                </>
            }
        />
    );
}

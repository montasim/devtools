import { Camera01Icon, ImageUploadIcon, QrCodeIcon } from '@hugeicons/core-free-icons';

import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { ToolWorkspace } from '@/components/shell/tool-workspace';
import { QrScannerPreview } from '@/components/ui/qr-scanner-preview';
import { Text } from '@/components/ui/typography';
import { BarSpacer, Canvas } from '@/components/ui/workspace';
import { useOpenedFiles } from '@/hooks/use-opened-files';
import { useQrScan } from '@/hooks/use-qr-scan';
import { downloadBlob, downloadText } from '@/lib/download';
import { FILE_LIMITS } from '@/lib/file-limits';
import { byteLabel } from '@/lib/text-counts';
import { t } from '@/lib/language';

export function QrScannerPage({ title = 'QR code scanner', tasks, state }: PageTypeProps) {
    const [file] = useOpenedFiles('qr-code-scanner');
    const scan = useQrScan(file);
    const camera = !file && Boolean(scan.stream || scan.text);
    const text = scan.text;
    return (
        <ToolWorkspace
            state={state && state !== 'ready' ? state : file || camera ? 'ready' : 'empty'}
            states={{
                drop: {
                    icon: ImageUploadIcon,
                    title: 'Drop a QR image',
                    detail: scan.error || 'JPG, PNG or WebP. It stays on this device.',
                    action: 'Choose image',
                    limit: FILE_LIMITS.image,
                    folder: 'Scan with camera',
                    folderIcon: Camera01Icon,
                    onFolder: scan.start,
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
                          onRemove: scan.reset,
                      }
                    : camera
                      ? {
                            name: t('Camera'),
                            detail: text ? 'QR code found' : 'Looking for a QR code',
                            icon: Camera01Icon,
                            onRemove: scan.reset,
                        }
                      : undefined
            }
            exactFormats
            optionsRight
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                items: [
                    ...(text
                        ? [{ label: 'Text', onSelect: () => downloadText('qr-code.txt', text) }]
                        : []),
                    ...(file
                        ? [{ label: 'Image', onSelect: () => downloadBlob(file.name, file) }]
                        : []),
                ],
            }}
            main={(size) => (
                <Canvas>
                    <QrScannerPreview
                        source={file && scan.source}
                        stream={scan.stream}
                        text={text}
                        notice={scan.notice}
                        size={size}
                        onStop={scan.reset}
                    />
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

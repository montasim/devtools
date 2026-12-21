import type { PhotoEditorTool } from '@/components/page-types/photo-editor-tools';
import { settingOf } from '@/components/page-types/pdf-run';
import { Text } from '@/components/ui/typography';
import { useToolValues } from '@/hooks/use-tool-values';
import { useOpenedFiles } from '@/hooks/use-opened-files';
import { photoResult } from '@/lib/photo-result';

export function PhotoStatus({ tool, kind }: { tool?: PhotoEditorTool; kind: string }) {
    const values = useToolValues();
    const opened = useOpenedFiles(kind === 'qr-code-scanner' ? 'qr-code-scanner' : '');
    const status = tool?.status;
    if (kind === 'qr-code-scanner' && opened.length === 0)
        return (
            <Text size="inherit" tone="muted">
                Drop a QR image to scan it
            </Text>
        );
    return (
        <Text size="inherit" tone="muted">
            {typeof status === 'function'
                ? status((key) => settingOf(values, key))
                : (status ?? photoResult(kind, values?.fields ?? [], values?.values ?? {}).status)}
        </Text>
    );
}

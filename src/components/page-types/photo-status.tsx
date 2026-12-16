import type { PhotoEditorTool } from '@/components/page-types/photo-editor-tools';
import { settingOf } from '@/components/page-types/pdf-run';
import { Text } from '@/components/ui/typography';
import { useToolValues } from '@/hooks/use-tool-values';
import { photoResult } from '@/lib/photo-result';

export function PhotoStatus({ tool, kind }: { tool?: PhotoEditorTool; kind: string }) {
    const values = useToolValues();
    const status = tool?.status;
    return (
        <Text size="inherit" tone="muted">
            {typeof status === 'function'
                ? status((key) => settingOf(values, key))
                : (status ?? photoResult(kind, values?.fields ?? [], values?.values ?? {}).status)}
        </Text>
    );
}

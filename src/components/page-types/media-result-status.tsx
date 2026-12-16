import { Text } from '@/components/ui/typography';
import { BarSpacer } from '@/components/ui/workspace';
import { useMediaResult } from '@/hooks/use-media-result';

export function MediaResultStatus({ kind }: { kind: 'video' | 'audio' }) {
    const result = useMediaResult(kind);
    return (
        <>
            <Text size="inherit" tone="muted">
                {result.status}
            </Text>
            <BarSpacer />
            <Text size="inherit" tone="muted">
                {result.file}
            </Text>
        </>
    );
}

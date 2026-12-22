import { Text } from '@/components/ui/typography';
import { BarSpacer } from '@/components/ui/workspace';
import { useMediaResult } from '@/hooks/use-media-result';
import type { MediaFacts } from '@/lib/media-edit';

export function MediaResultStatus({
    kind,
    facts,
}: {
    kind: 'video' | 'audio';
    facts?: MediaFacts;
}) {
    const result = useMediaResult(kind, facts);
    const unchanged = result.status.startsWith('Read on this device');
    return (
        <>
            <Text size="inherit" tone="muted">
                {result.status}
            </Text>
            {unchanged ? null : (
                <>
                    <BarSpacer />
                    <Text size="inherit" tone="muted">
                        {result.file}
                    </Text>
                </>
            )}
        </>
    );
}

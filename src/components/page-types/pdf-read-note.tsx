import { liveStamp, type PdfStamp } from '@/components/page-types/pdf-read-tools';
import { settingOf } from '@/components/page-types/pdf-run';
import { Text } from '@/components/ui/typography';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { useToolValues } from '@/hooks/use-tool-values';

export function PdfReadNote({
    stamp = {},
    page,
    total,
}: {
    stamp?: PdfStamp;
    page: number;
    total: number;
}) {
    const identity = useToolIdentity();
    const values = useToolValues();
    const note = liveStamp(identity?.id, stamp, (key) => settingOf(values, key), page, total).note;
    return note ? (
        <Text size="inherit" tone="muted">
            {note}
        </Text>
    ) : null;
}

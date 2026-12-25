import { ResultPanel } from '@/components/ui/figures';
import { Heading, Text } from '@/components/ui/typography';
import { t } from '@/lib/language';

export function PdfSealed({ name }: { name: string }) {
    return (
        <ResultPanel narrow>
            <Heading level={3}>{t('The new password is set')}</Heading>
            <Text size="xs" tone="muted">
                {t(
                    '{{a}} stays locked, so its pages are not shown here. Download it, then open it with the new password.',
                    { a: name },
                )}
            </Text>
        </ResultPanel>
    );
}

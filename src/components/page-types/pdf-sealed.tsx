import { ResultPanel } from '@/components/ui/figures';
import { Heading, Text } from '@/components/ui/typography';

export function PdfSealed({ name }: { name: string }) {
    return (
        <ResultPanel narrow>
            <Heading level={3}>The new password is set</Heading>
            <Text size="xs" tone="muted">
                {`${name} stays locked, so its pages are not shown here. Download it, then open it with the new password.`}
            </Text>
        </ResultPanel>
    );
}

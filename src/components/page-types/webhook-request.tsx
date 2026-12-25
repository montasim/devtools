import { CodeBlock, CopyButton } from '@/components/ui/code';
import { Text } from '@/components/ui/typography';
import { InspectorSection, KeyValue } from '@/components/ui/workspace';
import { byteLabel } from '@/lib/text-counts';
import { HOOK_LIMITS } from '@/lib/webhook-limits';
import type { CaughtRequest } from '@/tools/dev-net/caller';
import { t } from '@/lib/language';

const SHOWN_LINES = 400;

function pretty(body: string) {
    try {
        return JSON.stringify(JSON.parse(body), null, 2);
    } catch {
        return body;
    }
}

export function WebhookRequest({ request }: { request: CaughtRequest }) {
    const lines = pretty(request.body).split('\n');
    return (
        <>
            <InspectorSection title={t('{{a}} request', { a: request.method })}>
                <KeyValue label="Path">{request.path}</KeyValue>
                <KeyValue label="From">{request.from}</KeyValue>
                <KeyValue label="Size">{byteLabel(request.size)}</KeyValue>
                <KeyValue label="Replied">{t('200 OK')}</KeyValue>
            </InspectorSection>
            <InspectorSection title={t('Headers · {{a}}', { a: request.headers.length })}>
                {request.headers.map(([name, value], index) => (
                    <KeyValue key={`${name}${index}`} label={name}>
                        {value}
                    </KeyValue>
                ))}
            </InspectorSection>
            <InspectorSection
                title="Body"
                action={request.body ? <CopyButton text={request.body} /> : undefined}
            >
                {request.body ? (
                    <CodeBlock lines={lines.slice(0, SHOWN_LINES)} wrap boxed numbered={false} />
                ) : (
                    <Text size="inherit" tone="muted">
                        {t('Sent without a body')}
                    </Text>
                )}
                {request.truncated ? (
                    <Text size="sm" tone="muted">
                        {t('Only the first')} {HOOK_LIMITS.bodyBytes / 1000} {t('KB are kept')}
                    </Text>
                ) : null}
            </InspectorSection>
        </>
    );
}

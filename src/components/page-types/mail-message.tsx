import { settingOf } from '@/components/page-types/pdf-run';
import { CodeBlock, CodeSurface, Pane, PaneToolbar } from '@/components/ui/code';
import { Prose, ProseParagraph, ProseTitle } from '@/components/ui/prose';
import { KeyValue } from '@/components/ui/workspace';
import { useToolValues } from '@/hooks/use-tool-values';
import type { Mail } from '@/lib/eml';
import { t } from '@/lib/language';

export function MailMessage({ mail }: { mail: Mail }) {
    const view = String(settingOf(useToolValues(), 'view') ?? 'Plain text');
    if (view === 'Headers')
        return (
            <Pane>
                <CodeSurface>
                    <CodeBlock lines={mail.headers} numbered={false} wrap />
                </CodeSurface>
            </Pane>
        );
    const paragraphs = mail.text.split(/\n{2,}/).filter((paragraph) => paragraph.trim());
    return (
        <Pane>
            <PaneToolbar>
                {(
                    [
                        ['From', mail.from],
                        ['To', mail.to],
                        ['Date', mail.date],
                    ] as const
                )
                    .filter(([, value]) => value)
                    .map(([label, value]) => (
                        <KeyValue key={label} label={label}>
                            {value}
                        </KeyValue>
                    ))}
            </PaneToolbar>
            {view === 'HTML' ? (
                <Prose>
                    <ProseTitle>{mail.subject || t('(No subject)')}</ProseTitle>
                    {paragraphs.map((paragraph, index) => (
                        <ProseParagraph key={index}>{paragraph}</ProseParagraph>
                    ))}
                </Prose>
            ) : (
                <CodeSurface>
                    <CodeBlock
                        lines={[`Subject: ${mail.subject}`, '', ...mail.text.split('\n')]}
                        numbered={false}
                        wrap
                    />
                </CodeSurface>
            )}
        </Pane>
    );
}

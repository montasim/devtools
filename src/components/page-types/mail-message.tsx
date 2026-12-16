import { settingOf } from '@/components/page-types/pdf-run';
import { CodeBlock, CodeSurface, Pane, PaneToolbar } from '@/components/ui/code';
import { Prose, ProseParagraph, ProseTitle } from '@/components/ui/prose';
import { KeyValue } from '@/components/ui/workspace';
import { useToolValues } from '@/hooks/use-tool-values';

const SUBJECT = 'Invoice 1042 and the Q1 plan';

const HEADERS: [string, string][] = [
    ['From', 'Ada Rahman <ada@example.org>'],
    ['To', 'team@example.com'],
    ['Date', 'Tue, 15 Dec 2026, 09:12'],
];

const RAW_HEADERS = [
    'Return-Path: <ada@example.org>',
    'Received: from mail.example.org (mail.example.org [203.0.113.7])',
    '    by mx.example.com with ESMTPS; Tue, 15 Dec 2026 09:12:04 +0000',
    'Authentication-Results: mx.example.com; spf=pass; dkim=pass header.d=example.org',
    'From: Ada Rahman <ada@example.org>',
    'To: team@example.com',
    `Subject: ${SUBJECT}`,
    'Date: Tue, 15 Dec 2026 09:12:00 +0000',
    'Message-ID: <8f2a@example.org>',
    'MIME-Version: 1.0',
    'Content-Type: multipart/mixed; boundary="b1_8f2a"',
];

const BODY = [
    'Hi all,',
    'Attached is invoice 1042 for December, plus the draft plan for Q1. The plan has the three launches we talked about and a rough budget.',
    'Could you send comments by Friday? I’ll merge them over the weekend.',
    'Thanks, Ada',
];

export function MailMessage() {
    const view = String(settingOf(useToolValues(), 'view') ?? 'Plain text');
    if (view === 'Headers')
        return (
            <Pane>
                <CodeSurface>
                    <CodeBlock lines={RAW_HEADERS} numbered={false} wrap />
                </CodeSurface>
            </Pane>
        );
    return (
        <Pane>
            <PaneToolbar>
                {HEADERS.map(([label, value]) => (
                    <KeyValue key={label} label={label}>
                        {value}
                    </KeyValue>
                ))}
            </PaneToolbar>
            {view === 'HTML' ? (
                <Prose>
                    <ProseTitle>{SUBJECT}</ProseTitle>
                    {BODY.map((paragraph) => (
                        <ProseParagraph key={paragraph}>{paragraph}</ProseParagraph>
                    ))}
                </Prose>
            ) : (
                <CodeSurface>
                    <CodeBlock
                        lines={[`Subject: ${SUBJECT}`, '', ...BODY.flatMap((p) => [p, ''])]}
                        numbered={false}
                        wrap
                    />
                </CodeSurface>
            )}
        </Pane>
    );
}

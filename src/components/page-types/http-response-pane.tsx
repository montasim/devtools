import { useMemo, useState } from 'react';

import { Badge } from '@/components/ui/badge';
import {
    CodeBlock,
    CodeSurface,
    CopyButton,
    Pane,
    PaneToolbar,
    Placeholder,
    StatusNote,
} from '@/components/ui/code';
import { DataTable } from '@/components/ui/data-table';
import { ResultEmpty } from '@/components/ui/result-empty';
import { LinesSkeleton } from '@/components/ui/skeleton';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { BarSpacer } from '@/components/ui/workspace';
import { byteLabel } from '@/lib/text-counts';
import { prettyBody, statusLine, type HttpResult } from '@/tools/dev-net/http';
import { msText } from '@/tools/dev-net/report';
import { t } from '@/lib/language';

const SHOWN_LINES = 3000;

const PHASES = [
    ['dns', 'DNS lookup'],
    ['connect', 'Connect'],
    ['tls', 'TLS handshake'],
    ['wait', 'Waiting for the server'],
    ['download', 'Download'],
    ['total', 'Total'],
] as const;

const toneOf = (status: number) =>
    status < 300 ? 'success' : status < 400 ? 'neutral' : status < 500 ? 'warning' : 'danger';

export function HttpResponsePane({
    result,
    working,
    failed,
}: {
    result?: HttpResult;
    working: boolean;
    failed: boolean;
}) {
    const [view, setView] = useState('body');
    const lines = useMemo(() => (result ? prettyBody(result).split('\n') : []), [result]);
    const timing = PHASES.flatMap(([key, name]) => {
        const time = result?.timing[key];
        return time === undefined ? [] : [[name, msText(time)]];
    });
    return (
        <Pane>
            <PaneToolbar>
                {result ? (
                    <>
                        <Badge tone={toneOf(result.status)}>{statusLine(result)}</Badge>
                        <StatusNote>
                            {msText(result.timing.total)} · {byteLabel(result.size)}
                        </StatusNote>
                    </>
                ) : (
                    <StatusNote>
                        {working ? t('Waiting for the server') : t('Not sent yet')}
                    </StatusNote>
                )}
                <BarSpacer />
                {result ? (
                    <ToggleGroup
                        type="single"
                        value={view}
                        onValueChange={(next) => next && setView(next)}
                        aria-label={t('Response view')}
                    >
                        <ToggleGroupItem value="body">{t('Body')}</ToggleGroupItem>
                        <ToggleGroupItem value="headers">
                            {t('Headers ·')} {result.headers.length}
                        </ToggleGroupItem>
                        <ToggleGroupItem value="timing">{t('Timing')}</ToggleGroupItem>
                    </ToggleGroup>
                ) : null}
                {result && view === 'body' && lines.join('') ? (
                    <CopyButton get={() => lines.join('\n')} />
                ) : null}
            </PaneToolbar>
            {!result ? (
                working ? (
                    <LinesSkeleton />
                ) : (
                    <ResultEmpty
                        title={failed ? 'No response' : 'The response will appear here'}
                        hint={
                            failed
                                ? 'Change the request, then send it again.'
                                : 'Type a URL or paste a cURL command in the settings, then press Send.'
                        }
                    />
                )
            ) : view === 'headers' ? (
                <DataTable
                    worded
                    columns={['Header', 'Value']}
                    rows={result.headers.map(([name, value]) => [name, value || '(empty)'])}
                    wrap
                />
            ) : view === 'timing' ? (
                <DataTable worded columns={['Phase', 'Time']} rows={timing} />
            ) : result.binary ? (
                <Placeholder tone="muted">
                    {t('The body is binary (')}
                    {byteLabel(result.size)}
                    {t('), so it isn’t shown.')}
                </Placeholder>
            ) : lines.join('') ? (
                <CodeSurface>
                    <CodeBlock lines={lines.slice(0, SHOWN_LINES)} wrap />
                </CodeSurface>
            ) : (
                <Placeholder tone="muted">
                    {statusLine(result)}
                    {t(': the server sent no body')}
                </Placeholder>
            )}
            {result && view === 'body' && (result.truncated || lines.length > SHOWN_LINES) ? (
                <PaneToolbar size="compact">
                    <StatusNote>
                        {result.truncated
                            ? t('Only the first 2 MB were read')
                            : t('First {{a}} lines shown; the download has all of them', {
                                  a: SHOWN_LINES.toLocaleString('en-US'),
                              })}
                    </StatusNote>
                </PaneToolbar>
            ) : null}
        </Pane>
    );
}

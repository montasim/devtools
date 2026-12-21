import { Search01Icon } from '@hugeicons/core-free-icons';
import { useState } from 'react';

import { DevRefDetails } from '@/components/page-types/dev-ref-details';
import { DevRefList } from '@/components/page-types/dev-ref-list';
import { DevRefStatus } from '@/components/page-types/dev-ref-status';
import { DEV_REF_TOOLS } from '@/components/page-types/dev-ref-tools';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { CodeBlock, Token } from '@/components/ui/code';
import { Input } from '@/components/ui/input';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Text } from '@/components/ui/typography';
import { InspectorSection, KeyValue } from '@/components/ui/workspace';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { useRefRows, useRefRun } from '@/hooks/use-ref-rows';
import { useToolValuesStore } from '@/stores/tool-values';
import { downloadBlob, downloadText } from '@/lib/download';
import { csvFromRows, docx } from '@/lib/file-formats';
import { fileNameFor } from '@/lib/shown-result';
import { rowsMatching } from '@/lib/text-find';
import type { HistorySeed } from '@/lib/tool-history';

const STATES: ToolStates = {
    work: {
        title: 'Searching',
        steps: [{ label: 'Search the codes', seconds: 1, total: 74, unit: 'codes' }],
    },
    error: {
        title: 'No codes match “4044”',
        detail: 'Try a 3-digit code or a word from the meaning, such as “rate limit”.',
        action: 'Clear search',
    },
    warning: {
        title: 'Not an official code',
        detail: '499 is used by nginx only. Shown with that note.',
    },
};

const CODES = [
    ['101', 'Switching Protocols', 'The server is switching, e.g. to WebSocket.'],
    ['200', 'OK', 'The request worked.'],
    ['201', 'Created', 'A new resource was made.'],
    ['204', 'No Content', 'Worked; nothing to send back.'],
    ['301', 'Moved Permanently', 'Use the new address from now on.'],
    ['304', 'Not Modified', 'Your cached copy is still good.'],
    ['400', 'Bad Request', 'The server couldn’t read the request.'],
    ['401', 'Unauthorized', 'Sign-in is missing or wrong.'],
    ['403', 'Forbidden', 'Signed in, but not allowed.'],
    ['404', 'Not Found', 'Nothing at this address.'],
    ['409', 'Conflict', 'Clashes with the current state.'],
    ['418', 'I’m a teapot', 'A joke code; never used for real.'],
    ['429', 'Too Many Requests', 'Slow down; rate limit reached.'],
    ['500', 'Internal Server Error', 'Something broke on the server.'],
    ['502', 'Bad Gateway', 'An upstream server answered badly.'],
    ['503', 'Service Unavailable', 'Down or overloaded; try later.'],
] satisfies [string, string, string][];

const HISTORY: HistorySeed[] = [
    { label: 'Search “rate limit”', kind: 'edit', minutesAgo: 6 },
    { label: 'Open 429', kind: 'open', minutesAgo: 5 },
    { label: 'Copy the meaning', kind: 'export', minutesAgo: 1 },
];

const REF_COLUMNS = ['Value', 'Name', 'Detail'];

export function DevReferencePage({ title = 'HTTP status codes', tasks, state }: PageTypeProps) {
    const identity = useToolIdentity();
    const tool = identity ? DEV_REF_TOOLS[identity.id] : undefined;
    const noun = tool?.noun ?? 'codes';
    const [group, setGroup] = useState('4xx');
    const mime = identity?.id === 'mime-type-lookup';
    const configuredCategory = useToolValuesStore(
        (store) => store.tools['mime-type-lookup']?.category,
    );
    const searchLabel = mime
        ? 'Search MIME types and extensions'
        : tool
          ? `Search ${noun} and meanings`
          : 'Search codes and meanings';
    const category = mime
        ? ['application', 'audio', 'font', 'image', 'model', 'text', 'video'].includes(
              String(configuredCategory),
          )
            ? String(configuredCategory)
            : 'all'
        : group;
    const codes = CODES.filter(
        ([code]) => (mime ? category === 'all' : category === 'All') || code[0] === category[0],
    );
    const [search, setSearch] = useState('');
    const rows = rowsMatching(tool?.rows ?? codes, search).filter(([, type]) =>
        mime && category !== 'all' ? type.startsWith(`${category}/`) : true,
    );
    const first =
        (tool?.rows[tool.selected] ?? CODES.find(([code]) => code === '401'))?.join('|') ?? '';
    const [picked, setPicked] = useState(first);
    const row = rows.find((entry) => entry.join('|') === picked) ?? rows[0];
    const own = row?.join('|') === first;
    const live = useRefRun();
    const shown = useRefRows(rows).rows;
    const file = (extension: string) => fileNameFor(title, extension);
    const downloads: Record<string, () => void> = {
        CSV: () =>
            downloadText(file('csv'), `${csvFromRows([REF_COLUMNS, ...shown])}\n`, 'text/csv'),
        JSON: () =>
            downloadText(
                file('json'),
                JSON.stringify(
                    shown.map(([value, name, detail]) => ({ value, name, detail })),
                    null,
                    2,
                ),
                'application/json',
            ),
        'Word (.docx)': () => downloadBlob(file('docx'), docx(shown.map((row) => row.join(' · ')))),
    };
    return (
        <ToolWorkspace
            run={live.tool ? live : undefined}
            history={
                tool
                    ? [
                          {
                              label: `Open ${tool.rows[tool.selected]?.[1] ?? noun}`,
                              kind: 'open',
                              minutesAgo: 5,
                          },
                          { label: 'Copy the details', kind: 'export', minutesAgo: 1 },
                      ]
                    : HISTORY
            }
            state={state}
            states={
                tool
                    ? {
                          work: {
                              title: `Searching the ${noun}`,
                              steps: [
                                  {
                                      label: `Search the ${noun}`,
                                      seconds: 1,
                                      total: tool.total,
                                      unit: noun,
                                  },
                              ],
                          },
                          error: {
                              title: `No ${noun} match`,
                              detail: 'Try a shorter word, or choose All.',
                              action: 'Clear search',
                          },
                          warning: {
                              title: 'Partial list',
                              detail: `The most used ${noun} are shown first.`,
                          },
                      }
                    : STATES
            }
            title={title}
            tasks={tasks ?? [{ label: title }]}
            canUndo
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                items: Object.entries(downloads).map(([label, onSelect]) => ({ label, onSelect })),
            }}
            sheetTitle="Details"
            options={
                <>
                    <Input
                        icon={Search01Icon}
                        width="wide"
                        placeholder={searchLabel}
                        aria-label={searchLabel}
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                    />
                    {mime ? null : (
                        <ToggleGroup
                            type="single"
                            value={group}
                            onValueChange={(next) => (next ? setGroup(next) : undefined)}
                            aria-label="Class"
                        >
                            {['All', '1xx', '2xx', '3xx', '4xx', '5xx'].map((choice) => (
                                <ToggleGroupItem key={choice} value={choice}>
                                    {choice}
                                </ToggleGroupItem>
                            ))}
                        </ToggleGroup>
                    )}
                </>
            }
            main={<DevRefList rows={rows} picked={picked} onPick={setPicked} noun={noun} />}
            status={
                <DevRefStatus
                    rows={rows}
                    total={tool?.total ?? 63}
                    noun={noun}
                    filterOverride={mime && category !== 'all' ? category : undefined}
                />
            }
            inspectorLabel="Details"
            inspector={
                tool ? (
                    <DevRefDetails tool={tool} picked={picked} />
                ) : !row ? (
                    <InspectorSection title="Nothing selected">
                        <Text size="inherit">
                            No {noun} match “{search.trim()}”.
                        </Text>
                    </InspectorSection>
                ) : (
                    <>
                        <InspectorSection title={`${row?.[0]} ${row?.[1]}`}>
                            <Text size="inherit">
                                {own
                                    ? 'The request has no valid credentials. Send them in the Authorization header and retry.'
                                    : row?.[2]}
                            </Text>
                            <KeyValue label="Spec">RFC 9110 §15</KeyValue>
                            {own ? <KeyValue label="Retry">After signing in</KeyValue> : null}
                        </InspectorSection>
                        <InspectorSection title="Example">
                            <CodeBlock
                                lines={[
                                    <>
                                        HTTP/1.1 <Token kind="number">{row?.[0]}</Token>
                                    </>,
                                    own ? 'WWW-Authenticate: Bearer' : `Status: ${row?.[1]}`,
                                ]}
                            />
                        </InspectorSection>
                    </>
                )
            }
        />
    );
}

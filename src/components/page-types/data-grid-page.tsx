import {
    Add01Icon,
    Sorting01Icon,
    ChartColumnIcon,
    CircleIcon,
    FilterHorizontalIcon,
    MagicWand01Icon,
    Search01Icon,
    Table01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useState } from 'react';

import { DataGridFound } from '@/components/page-types/data-grid-found';
import { DataGridFoundStatus } from '@/components/page-types/data-grid-found-status';
import { DataTableDetails } from '@/components/page-types/data-table-details';
import { DataTableMain } from '@/components/page-types/data-table-main';
import { DataTableStatus } from '@/components/page-types/data-table-status';
import { DataToolStatus } from '@/components/page-types/data-tool-status';
import { DataToolTable } from '@/components/page-types/data-tool-table';
import { DATA_TABLE_TOOLS } from '@/components/page-types/data-table-tools';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { Button } from '@/components/ui/button';
import { Placeholder, StatusNote } from '@/components/ui/code';
import { DataTable, MiniHistogram } from '@/components/ui/data-table';
import { Input } from '@/components/ui/input';
import {
    BarSpacer,
    HistoryItem,
    HistoryList,
    InspectorSection,
    KeyValue,
} from '@/components/ui/workspace';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { FILE_LIMITS } from '@/lib/file-limits';
import { TABLE_TOOL_IDS, tableView } from '@/lib/csv-tools';
import { rowsMatching } from '@/lib/text-find';
import type { HistorySeed } from '@/lib/tool-history';

const STATES: ToolStates = {
    drop: {
        icon: Table01Icon,
        title: 'Drop a CSV or TSV',
        detail: 'Or paste rows. It opens as a table you can sort, filter and clean.',
        action: 'Choose file',
        limit: FILE_LIMITS.table,
    },
    work: {
        title: 'Reading orders.csv',
        steps: [
            { label: 'Read the rows', seconds: 8, total: 1200000, unit: 'rows' },
            { label: 'Detect column types', seconds: 1.5 },
            { label: 'Build the grid', seconds: 1 },
        ],
    },
    error: {
        title: 'Rows have different lengths',
        detail: 'Row 418 has 9 values; the header has 8. Probably a comma inside an unquoted field.',
        action: 'Show row 418',
    },
    warning: {
        title: 'Delimiter guessed',
        detail: 'No header row found, so the first row is treated as data. Switch on Header row if it’s names.',
    },
};

const COLUMNS = ['#', 'id', 'customer', 'email', 'total', 'status', 'date'];
const ROWS = [
    ['1', 'A1', 'Rahim', 'rahim@ex.com', '120.00', 'paid', '2026-11-02'],
    ['2', 'A2', 'Lena', '', '85.50', '—', '2026-11-02'],
    ['3', 'A3', 'Kofi', 'kofi@ex.com', '240.00', 'paid', '2026-11-03'],
    ['4', 'A4', 'Mei', 'mei@ex.com', '60.00', 'refund', '2026-11-03'],
    ['5', 'A5', 'Ana', 'ana@ex.com', '110.00', 'paid', '2026-11-04'],
    ['6', 'A6', 'Ola', 'ola@ex.com', '75.25', '—', '2026-11-05'],
    ['7', 'A7', 'Ravi', 'ravi@ex.com', '310.00', 'paid', '2026-11-05'],
    ['8', 'A8', 'Sun', 'sun@ex.com', '42.00', 'paid', '2026-11-06'],
];
const PHONE_COLUMNS = [0, 2, 4];

const HISTORY: HistorySeed[] = [
    { label: 'Open orders.csv', kind: 'open', minutesAgo: 40 },
    { label: 'Sort by total', kind: 'setting', minutesAgo: 33 },
    { label: 'Trim spaces', kind: 'edit', minutesAgo: 20 },
    { label: 'Remove 3 duplicates', kind: 'edit', minutesAgo: 18 },
    { label: 'Fill missing email', kind: 'edit', minutesAgo: 6 },
];

const ACTIONS = [
    { label: 'Filter', icon: FilterHorizontalIcon },
    { label: 'Sort', icon: Sorting01Icon },
    { label: 'Clean', icon: MagicWand01Icon },
    { label: 'Chart', icon: ChartColumnIcon },
];

export function DataTablePage({ title = 'CSV cleaner', tasks, state }: PageTypeProps) {
    const identity = useToolIdentity();
    const [action, setAction] = useState('Clean');
    const [added, setAdded] = useState(0);
    const [search, setSearch] = useState('');
    const searching = Boolean(search.trim());
    const found = rowsMatching(ROWS, search, true);
    const tool = identity ? DATA_TABLE_TOOLS[identity.id] : undefined;
    const csv = identity && TABLE_TOOL_IDS.has(identity.id) ? identity.id : undefined;
    const opened = csv ? tableView(csv, () => undefined).file : tool?.file;
    const states: ToolStates = csv
        ? {
              ...STATES,
              drop: {
                  icon: Table01Icon,
                  title: 'Drop a CSV or TSV',
                  detail: 'Or paste rows.',
                  action: 'Choose file',
                  limit: FILE_LIMITS.table,
              },
              work: { ...STATES.work, title: `Reading ${opened?.name ?? 'orders.csv'}` },
          }
        : STATES;
    const history: HistorySeed[] = csv
        ? [
              { label: `Open ${opened?.name ?? 'orders.csv'}`, kind: 'open', minutesAgo: 12 },
              { label: title, kind: 'run', minutesAgo: 11 },
          ]
        : tool?.file
          ? [{ label: `Open ${tool.file.name}`, kind: 'open', minutesAgo: 8 }]
          : HISTORY;
    return (
        <ToolWorkspace
            history={history}
            state={state}
            states={states}
            title={title}
            tasks={tasks ?? [{ label: title }]}
            file={{
                name: opened?.name ?? 'orders.csv',
                detail: opened?.detail ?? '1,204 rows · 8 columns',
                icon: Table01Icon,
                onRemove: () => undefined,
            }}
            canUndo
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                items: (tool?.downloads ?? ['CSV', 'TSV', 'JSON', 'Excel']).map((label) => ({
                    label,
                })),
            }}
            sheetTitle="Column and steps"
            options={
                <>
                    <Input
                        icon={Search01Icon}
                        width="wide"
                        placeholder="Search rows"
                        aria-label="Search rows"
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                    />
                    {ACTIONS.map((item) => (
                        <Button
                            key={item.label}
                            size="sm"
                            aria-pressed={action === item.label}
                            onClick={() => setAction(item.label)}
                        >
                            <HugeiconsIcon icon={item.icon} />
                            {item.label}
                        </Button>
                    ))}
                    <BarSpacer />
                    <StatusNote>3 duplicates · 2 missing</StatusNote>
                </>
            }
            main={(size) =>
                searching && (csv || tool) ? (
                    <DataGridFound query={search} tool={tool} />
                ) : searching && !found.length ? (
                    <Placeholder tone="centered">
                        Nothing matches “{search.trim()}”. Try part of a name, a number or a date.
                    </Placeholder>
                ) : csv ? (
                    <DataTableMain />
                ) : tool ? (
                    <DataToolTable tool={tool} />
                ) : size === 'phone' ? (
                    <DataTable
                        columns={PHONE_COLUMNS.map((index) => COLUMNS[index] ?? '')}
                        rows={found.map((row) => PHONE_COLUMNS.map((index) => row[index] ?? ''))}
                        selectedColumn="total"
                    />
                ) : (
                    <DataTable columns={COLUMNS} rows={found} selectedColumn="total" />
                )
            }
            status={
                searching && (csv || tool) ? (
                    <DataGridFoundStatus query={search} tool={tool} />
                ) : csv ? (
                    <DataTableStatus />
                ) : (
                    <>
                        {tool ? (
                            <DataToolStatus tool={tool} />
                        ) : (
                            <StatusNote tone={found.length ? undefined : 'warning'}>
                                {searching
                                    ? `${found.length} of ${ROWS.length} rows match “${search.trim()}”`
                                    : '1,204 rows · 8 columns · UTF-8 · comma'}
                            </StatusNote>
                        )}
                        <BarSpacer />
                        {tool || searching ? null : <StatusNote>Row 1–8</StatusNote>}
                    </>
                )
            }
            inspectorLabel="Column and steps"
            keepInspector={Boolean(tool || csv)}
            inspector={
                csv ? (
                    <DataTableDetails />
                ) : tool ? (
                    <InspectorSection title={tool.section}>
                        {tool.facts.map(([label, value]) => (
                            <KeyValue key={label} label={label}>
                                {value}
                            </KeyValue>
                        ))}
                        {tool.histogram ? (
                            <MiniHistogram label={tool.section} values={tool.histogram} />
                        ) : null}
                    </InspectorSection>
                ) : (
                    <>
                        <InspectorSection title="Column: total">
                            <KeyValue label="Type">Number</KeyValue>
                            <KeyValue label="Mean">115.34</KeyValue>
                            <KeyValue label="Min · max">4.00 · 980.00</KeyValue>
                            <KeyValue label="Missing">0</KeyValue>
                            <MiniHistogram
                                label="Distribution of total"
                                values={[20, 34, 44, 26, 12, 8, 4]}
                            />
                        </InspectorSection>
                        <InspectorSection title="Cleaning steps">
                            <HistoryList label="Cleaning steps">
                                <HistoryItem icon={CircleIcon}>Trim spaces</HistoryItem>
                                <HistoryItem icon={CircleIcon}>Remove duplicates · 3</HistoryItem>
                                <HistoryItem icon={CircleIcon} current={added === 0}>
                                    Fill missing email · blank
                                </HistoryItem>
                                {Array.from({ length: added }, (_, index) => (
                                    <HistoryItem
                                        key={index}
                                        icon={CircleIcon}
                                        current={index === added - 1}
                                    >
                                        New step {index + 1} · choose an action
                                    </HistoryItem>
                                ))}
                            </HistoryList>
                            <Button size="sm" onClick={() => setAdded(added + 1)}>
                                <HugeiconsIcon icon={Add01Icon} />
                                Add a step
                            </Button>
                        </InspectorSection>
                    </>
                )
            }
        />
    );
}

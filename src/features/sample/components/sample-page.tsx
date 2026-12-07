import {
    ArrowDown01Icon,
    ArrowRight01Icon,
    DiceIcon,
    Search01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useNavigate } from '@tanstack/react-router';
import { useDeferredValue, useEffect, useId, useMemo, useState } from 'react';

import { SAMPLE_DATA_LIST, type SampleDataEntry } from '@legacy/sample/utils/sample-data';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { CopyChip } from '@/features/json/components/result/cards-view';
import { NoMatches } from '@/features/json/components/result/states';
import { TableView } from '@/features/json/components/result/table-view';
import { highlight, type Language } from '@/features/json/engine';
import { taskLink, TASKS, type TaskId } from '@/features/json/tasks/registry';
import { loadIntoWorkspace } from '@/features/library/open-in-workspace';
import { ResultActions } from '@/features/security/components/security-results';
import { Bar, BarSelect, Card, Empty, Motion } from '@/features/security/components/security-ui';
import type { Operation } from '@/features/security/components/security-workspace';
import { usePreference } from '@/features/utilities/preferences';
import { Chips, NumberField, TextBox } from '@/features/utilities/components/kit';
import { GroupBand } from '@/features/utilities/components/reference-page';
import { cn } from '@/lib/utils';

import {
    DEFAULT_FIELDS,
    DATASETS,
    type Dataset,
    type FieldId,
    FIELDS,
    type Format,
    generateDataset,
    type Record_,
    sampleExtension,
} from '../fake';

/* ------------------------------------------------------------------------------------------ */
/* Generate                                                                                    */

const FIELD_GROUPS: { title: string; ids: FieldId[] }[] = [
    {
        title: 'Person',
        ids: [
            'id',
            'uuid',
            'firstName',
            'lastName',
            'fullName',
            'username',
            'email',
            'phone',
            'birthDate',
            'age',
        ],
    },
    { title: 'Work', ids: ['jobTitle', 'company', 'website'] },
    { title: 'Address', ids: ['street', 'city', 'postcode', 'country'] },
    { title: 'Account', ids: ['ip', 'createdAt', 'active'] },
];
const LABEL = Object.fromEntries(FIELDS.map((f) => [f.id, f.label])) as Record<FieldId, string>;
type View = 'table' | Format;
const VIEWS = [
    { value: 'table' as const, label: 'Table' },
    { value: 'json' as const, label: 'JSON' },
    { value: 'csv' as const, label: 'CSV' },
    { value: 'sql' as const, label: 'SQL' },
    { value: 'typescript' as const, label: 'TypeScript' },
];
const LANG: Record<Format, Language> = {
    json: 'json',
    csv: 'csv',
    sql: 'sql',
    typescript: 'typescript',
};
const DATASET_OPTIONS = DATASETS.map((value) => ({
    value,
    label: value[0].toUpperCase() + value.slice(1),
}));
const SHOWN = 100;

/** The chosen fields, in the order of the list, whatever order they were ticked in. */
const ordered = (picked: FieldId[]) => FIELDS.map((f) => f.id).filter((id) => picked.includes(id));

function Generate({ operation }: { operation: Operation }) {
    const [dataset, setDataset] = usePreference<Dataset>('sample.dataset', 'people');
    const [picked, setPicked] = usePreference<FieldId[]>('sample.fields', DEFAULT_FIELDS);
    const [rawCount, setCount] = usePreference('sample.count', 25);
    const [seed, setSeed] = usePreference('sample.seed', 1);
    const [view, setView] = usePreference<View>('sample.view', 'table');
    const [fieldsOpen, setFieldsOpen] = useState(false);
    const fieldListId = useId();
    const count = Math.max(1, Math.min(1000, Math.round(rawCount) || 1));
    const fields = useMemo(() => ordered(picked), [picked]);
    const format: Format = view === 'table' ? 'csv' : view;
    const {
        records: rows,
        output: text,
        columns,
    } = useMemo(
        () => generateDataset(dataset, fields, count, seed, format),
        [dataset, fields, count, seed, format],
    );
    const filename = dataset + '.' + sampleExtension(format);

    const { publish } = operation;
    useEffect(() => {
        publish(
            rows.length
                ? {
                      cards: rows.slice(0, SHOWN).map((r, i) => ({
                          label: String(r.fullName ?? r.email ?? `Row ${i + 1}`),
                          text: Object.entries(r)
                              .map(([key, value]) => `${LABEL[key as FieldId] ?? key}: ${value}`)
                              .join('\n'),
                      })),
                      text,
                      file: filename,
                  }
                : undefined,
        );
    }, [filename, publish, rows, text]);

    const toggle = (id: FieldId) =>
        setPicked(picked.includes(id) ? picked.filter((f) => f !== id) : [...picked, id]);
    return (
        <Card label="Sample data generator">
            <Bar
                className="gap-x-4"
                actions={
                    <>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setSeed(Math.floor(Math.random() * 2 ** 31))}
                            disabled={dataset === 'people' && !fields.length}
                        >
                            <HugeiconsIcon icon={DiceIcon} size={14} className="nudge nudge-tilt" />
                            Regenerate
                        </Button>
                        {rows.length > 0 && (
                            <ResultActions
                                operation={operation}
                                filename={filename}
                                copyLabel={view === 'table' ? 'CSV' : format.toUpperCase()}
                            />
                        )}
                    </>
                }
            >
                <BarSelect
                    label="Dataset"
                    options={DATASET_OPTIONS}
                    value={dataset}
                    onChange={setDataset}
                />
                <NumberField
                    label="Rows"
                    value={rawCount}
                    onChange={setCount}
                    min={1}
                    max={1000}
                    width="w-20"
                />
                <Chips label="View" value={view} onChange={setView} items={VIEWS} />
            </Bar>
            <div
                className={cn(
                    'grid min-h-0 flex-1',
                    dataset === 'people' &&
                        'grid-rows-[auto_minmax(0,1fr)] lg:grid-cols-[15rem_minmax(0,1fr)] lg:grid-rows-1',
                )}
            >
                {dataset === 'people' && (
                    <aside
                        aria-label="Fields"
                        className="border-b border-slate-200 lg:overflow-y-auto lg:border-r lg:border-b-0 dark:border-white/10"
                    >
                        <div className="flex h-10 items-center gap-2 px-4 text-xs text-slate-500 dark:text-slate-400">
                            <span className="hidden items-center gap-2 lg:inline-flex">
                                <span className="font-semibold tracking-wide uppercase">
                                    Fields
                                </span>
                                <span className="tabular-nums">{fields.length}</span>
                            </span>
                            <Button
                                size="sm"
                                variant="ghost"
                                className="-ml-2.5 lg:hidden"
                                aria-expanded={fieldsOpen}
                                aria-controls={fieldListId}
                                onClick={() => setFieldsOpen(!fieldsOpen)}
                            >
                                Fields <span className="tabular-nums">{fields.length}</span>
                                <HugeiconsIcon
                                    icon={ArrowDown01Icon}
                                    className={cn(fieldsOpen && 'rotate-180')}
                                />
                            </Button>
                            <Button
                                size="sm"
                                variant="ghost"
                                className="ml-auto"
                                onClick={() =>
                                    setPicked(
                                        fields.length === FIELDS.length
                                            ? DEFAULT_FIELDS
                                            : FIELDS.map((f) => f.id),
                                    )
                                }
                            >
                                {fields.length === FIELDS.length ? 'Reset fields' : 'Select all'}
                            </Button>
                        </div>
                        <div
                            id={fieldListId}
                            className={cn(
                                'grid grid-cols-2 gap-x-4 px-4 pb-3 sm:grid-cols-4 lg:grid-cols-1',
                                !fieldsOpen && 'max-lg:hidden',
                            )}
                        >
                            {FIELD_GROUPS.map((g) => (
                                <fieldset key={g.title} className="mb-2 min-w-0">
                                    <legend className="mb-1 text-[11px] font-medium text-slate-400">
                                        {g.title}
                                    </legend>
                                    {g.ids.map((id) => (
                                        <label
                                            key={id}
                                            className="flex h-7 cursor-pointer items-center gap-2 text-sm text-slate-700 dark:text-slate-200"
                                        >
                                            <Checkbox
                                                checked={picked.includes(id)}
                                                onCheckedChange={() => toggle(id)}
                                            />
                                            <span className="truncate">{LABEL[id]}</span>
                                        </label>
                                    ))}
                                </fieldset>
                            ))}
                        </div>
                    </aside>
                )}
                <Motion
                    motionKey={
                        !rows.length ? 'none' : `${dataset}${view}${seed}${count}${fields.join()}`
                    }
                    className="flex min-h-0 min-w-0 flex-col max-lg:min-h-[420px]"
                >
                    {!rows.length ? (
                        <Empty task="sample-generate" title="Pick the fields to fill">
                            Tick fields on the left: names, emails, phones, addresses, companies,
                            dates, IDs. Every record is fake, and the same seed gives the same
                            people.
                        </Empty>
                    ) : view === 'table' ? (
                        dataset === 'people' ? (
                            <RecordTable rows={rows as Record_[]} fields={fields} />
                        ) : (
                            <TableView cols={columns} rows={rows} note="" />
                        )
                    ) : (
                        <pre
                            className="min-h-0 flex-1 overflow-auto p-4 font-mono text-xs leading-relaxed whitespace-pre"
                            // highlight() escapes the text before colouring it
                            dangerouslySetInnerHTML={{ __html: highlight(text, LANG[view]) }}
                        />
                    )}
                </Motion>
            </div>
        </Card>
    );
}

function RecordTable({ rows, fields }: { rows: Record_[]; fields: FieldId[] }) {
    return (
        <div className="min-h-0 flex-1 overflow-auto">
            <table className="w-max min-w-full border-separate border-spacing-0 text-xs">
                <thead className="sticky top-0 z-10">
                    <tr>
                        {fields.map((f) => (
                            <th
                                key={f}
                                scope="col"
                                className="border-b border-slate-200 bg-slate-50 px-3 py-2 text-left font-semibold whitespace-nowrap text-slate-600 first:pl-4 dark:border-white/10 dark:bg-zinc-800 dark:text-slate-300"
                            >
                                {LABEL[f]}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody className="sec-cascade">
                    {rows.slice(0, SHOWN).map((r, i) => (
                        <tr key={i} className="sec-row hover:bg-slate-50 dark:hover:bg-white/5">
                            {fields.map((f) => (
                                <td
                                    key={f}
                                    className={cn(
                                        'border-b border-slate-100 px-3 py-1.5 whitespace-nowrap first:pl-4 dark:border-white/5',
                                        typeof r[f] === 'number' || f === 'uuid' || f === 'ip'
                                            ? 'font-mono tabular-nums'
                                            : '',
                                        typeof r[f] === 'boolean' &&
                                            (r[f]
                                                ? 'text-brand-700 dark:text-brand-300'
                                                : 'text-slate-400'),
                                    )}
                                >
                                    {typeof r[f] === 'boolean'
                                        ? r[f]
                                            ? 'Yes'
                                            : 'No'
                                        : String(r[f])}
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
            {rows.length > SHOWN && (
                <p className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                    The first {SHOWN} of {rows.length} rows are shown; Copy and Download include
                    them all.
                </p>
            )}
        </div>
    );
}

/* ------------------------------------------------------------------------------------------ */
/* Library                                                                                     */

type Category = SampleDataEntry['category'];
const CATEGORY: Record<Category, { label: string; language: Language; ext: string }> = {
    json: { label: 'JSON', language: 'json', ext: 'json' },
    xml: { label: 'XML', language: 'xml', ext: 'xml' },
    yaml: { label: 'YAML', language: 'yaml', ext: 'yaml' },
    sql: { label: 'SQL', language: 'sql', ext: 'sql' },
    text: { label: 'Text', language: 'text', ext: 'txt' },
    http: { label: 'HTTP', language: 'text', ext: 'http' },
    html: { label: 'HTML', language: 'html', ext: 'html' },
    css: { label: 'CSS', language: 'css', ext: 'css' },
    js: { label: 'JavaScript', language: 'typescript', ext: 'js' },
    base64: { label: 'Base64', language: 'text', ext: 'b64.txt' },
};
const ORDER = Object.keys(CATEGORY) as Category[];
/** Workspace tasks a snippet can open in (only the JSON-workspace tools take loaded text). */
const OPEN_IN: Partial<Record<Category, TaskId>> = {
    json: 'format' as TaskId,
    xml: 'xml-format' as TaskId,
    yaml: 'yaml-format' as TaskId,
    sql: 'sql-format' as TaskId,
    html: 'html-format' as TaskId,
    css: 'css-format' as TaskId,
    base64: 'b64-decode' as TaskId,
};
const OPEN_BY_ID: Record<string, TaskId> = {
    'text-csv': 'csv-table' as TaskId,
    'text-markdown': 'md-preview' as TaskId,
};
const openTask = (e: SampleDataEntry) => OPEN_BY_ID[e.id] ?? OPEN_IN[e.category];
const lang = (e: SampleDataEntry): Language =>
    e.id === 'text-csv'
        ? 'csv'
        : e.id === 'text-markdown'
          ? 'markdown'
          : CATEGORY[e.category].language;
const ext = (e: SampleDataEntry) =>
    e.id === 'text-csv' ? 'csv' : e.id === 'text-markdown' ? 'md' : CATEGORY[e.category].ext;
const bytes = (s: string) => {
    const n = new TextEncoder().encode(s).length;
    return n < 1024 ? `${n} B` : `${(n / 1024).toFixed(1)} KB`;
};
const CATEGORY_OPTIONS = [
    { value: 'all', label: `All · ${SAMPLE_DATA_LIST.length}` },
    ...ORDER.map((c) => ({
        value: c,
        label: `${CATEGORY[c].label} · ${SAMPLE_DATA_LIST.filter((e) => e.category === c).length}`,
    })),
] as const;

function Snippet({ entry }: { entry: SampleDataEntry }) {
    const navigate = useNavigate();
    const target = openTask(entry);
    const lines = entry.content.split('\n');
    return (
        <>
            <div className="flex flex-wrap items-start gap-x-3 gap-y-2 border-b border-slate-200 px-4 py-3 dark:border-white/10">
                <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                        {entry.title}
                        <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-white/10 dark:text-slate-300">
                            {CATEGORY[entry.category].label}
                        </span>
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {entry.description} · {lines.length} lines · {bytes(entry.content)}
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    {target && (
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                                loadIntoWorkspace({ task: target, content: entry.content });
                                void navigate(taskLink(target));
                            }}
                        >
                            Open in{' '}
                            {TASKS[target].label === 'Format'
                                ? CATEGORY[entry.category].label
                                : TASKS[target].label}
                            <HugeiconsIcon icon={ArrowRight01Icon} size={14} />
                        </Button>
                    )}
                    <CopyChip text={entry.content} what={entry.title} />
                </div>
            </div>
            <div className="flex min-h-0 flex-1 overflow-auto font-mono text-xs leading-relaxed">
                <ol
                    aria-hidden
                    className="sticky left-0 shrink-0 border-r border-slate-100 bg-white py-3 pr-3 pl-4 text-right text-slate-400 select-none dark:border-white/5 dark:bg-zinc-900"
                >
                    {lines.map((_, i) => (
                        <li key={i}>{i + 1}</li>
                    ))}
                </ol>
                <pre
                    className="min-w-0 flex-1 px-4 py-3 whitespace-pre"
                    // highlight() escapes the text before colouring it
                    dangerouslySetInnerHTML={{ __html: highlight(entry.content, lang(entry)) }}
                />
            </div>
        </>
    );
}

function Library({ operation }: { operation: Operation }) {
    const [query, setQuery] = useState('');
    const [category, setCategory] = usePreference<'all' | Category>('sample.category', 'all');
    const [picked, setPicked] = usePreference('sample.snippet', SAMPLE_DATA_LIST[0].id);
    const q = useDeferredValue(query.trim().toLowerCase());
    const shown = SAMPLE_DATA_LIST.filter(
        (e) =>
            (category === 'all' || e.category === category) &&
            (!q || `${e.title} ${e.description} ${e.category}`.toLowerCase().includes(q)),
    );
    const current = shown.find((e) => e.id === picked) ?? shown[0];

    const { publish } = operation;
    useEffect(() => {
        publish(
            current
                ? {
                      cards: [
                          {
                              label: current.title,
                              text: current.content,
                              detail: current.description,
                          },
                      ],
                      text: current.content,
                      file: `${current.id}.${ext(current)}`,
                  }
                : undefined,
        );
    }, [current, publish]);

    return (
        <Card label="Sample data library">
            <Bar
                className="gap-x-3"
                actions={
                    current && (
                        <ResultActions
                            operation={operation}
                            filename={`${current.id}.${ext(current)}`}
                        />
                    )
                }
            >
                <TextBox
                    label="Search samples"
                    icon={Search01Icon}
                    value={query}
                    onChange={setQuery}
                    placeholder="Search, e.g. users, GeoJSON, Docker or upsert"
                    className="sm:max-w-sm"
                />
                <BarSelect
                    label="Type"
                    value={category}
                    onChange={setCategory}
                    options={CATEGORY_OPTIONS}
                />
            </Bar>
            {!shown.length ? (
                <NoMatches title={`Nothing matches “${query.trim()}”`}>
                    Try a format (JSON, YAML, SQL) or a subject (user, product, config), or set Type
                    to All.
                </NoMatches>
            ) : (
                <div className="grid min-h-0 flex-1 lg:grid-cols-[20rem_minmax(0,1fr)]">
                    <nav
                        aria-label="Samples"
                        className="border-b border-slate-200 max-lg:max-h-72 max-lg:overflow-y-auto lg:overflow-y-auto lg:border-r lg:border-b-0 dark:border-white/10"
                    >
                        {ORDER.filter((c) => shown.some((e) => e.category === c)).map((c) => {
                            const items = shown.filter((e) => e.category === c);
                            return (
                                <section key={c} aria-label={CATEGORY[c].label}>
                                    <GroupBand
                                        title={CATEGORY[c].label}
                                        count={String(items.length)}
                                    />
                                    <ul className="sec-cascade">
                                        {items.map((e) => (
                                            <li key={e.id}>
                                                <button
                                                    type="button"
                                                    onClick={() => setPicked(e.id)}
                                                    aria-current={e.id === current?.id}
                                                    className={cn(
                                                        'sec-row block w-full border-l-2 border-transparent px-4 py-2 text-left hover:bg-slate-50 dark:hover:bg-white/5',
                                                        e.id === current?.id &&
                                                            'border-brand-500 bg-brand-50/70 dark:bg-brand-500/10',
                                                    )}
                                                >
                                                    <span className="block truncate text-sm font-medium text-slate-900 dark:text-white">
                                                        {e.title}
                                                    </span>
                                                    <span className="block truncate text-xs text-slate-500 dark:text-slate-400">
                                                        {e.description}
                                                    </span>
                                                </button>
                                            </li>
                                        ))}
                                    </ul>
                                </section>
                            );
                        })}
                    </nav>
                    <Motion
                        motionKey={current?.id ?? 'none'}
                        className="flex min-h-0 min-w-0 flex-col max-lg:min-h-[420px]"
                    >
                        {current && <Snippet entry={current} />}
                    </Motion>
                </div>
            )}
        </Card>
    );
}

export default function SamplePage({ task, operation }: { task: TaskId; operation: Operation }) {
    return task === 'sample-library' ? (
        <Library operation={operation} />
    ) : (
        <Generate operation={operation} />
    );
}

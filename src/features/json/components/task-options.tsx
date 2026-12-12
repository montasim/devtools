import { ArrowDown01Icon, ArrowUp01Icon, InformationCircleIcon } from '@hugeicons/core-free-icons';
import { jsonPathError } from '@/features/json/engine/jsonpath';
import { InsertControls } from '@/features/data-tools/controls';
import { FieldError } from '@/features/utilities/components/kit';
import { cn } from '@/lib/utils';
import { HugeiconsIcon } from '@hugeicons/react';
import { useState, useEffect } from 'react';

import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Segmented, type SegmentedItem } from '@/components/ui/segmented';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { useUiStore } from '@/stores/ui-store';
import { MarkdownControls } from './markdown-tools';

import {
    CODE_LANGUAGES,
    type CodeLanguage,
    CSV_DELIMITERS,
    type CsvDelimiter,
    type CsvDelimiterOption,
    DELIMITER_NAMES,
    type Indent,
    type KeywordCase,
    SQL_DIALECTS,
    type SqlDialect,
} from '../engine';
import {
    ART_GROUPS,
    EMOJI_CATEGORIES,
    ENTITY_MODES,
    type EntityMode,
    FANCY_GROUPS,
    LEET_GROUPS,
    SKIN_TONE_CHOICES,
    UNICODE_CATEGORIES,
    type UrlMode,
} from '../engine/encode';
import { AI_CLEAN_STEPS } from '../engine/ai-text';
import { CLEAN_STEPS, TEXT_CASES, type TextCase } from '../engine/text';
import { TEXT_SORT_ORDERS, type TextSettings, type TextSortOrder } from '../engine/text-operations';
import type { TaskOptions } from '../tasks/options';
import type { TaskId } from '../tasks/registry';

type SetOption = <K extends keyof TaskOptions>(key: K, value: TaskOptions[K]) => void;

interface TaskOptionsBarProps {
    task: TaskId;
    options: TaskOptions;
    setOption: SetOption;
    /** Compare shows Wrap lines with its other options (it has no status bar). */
    wrap?: boolean;
    onWrapChange?: (wrap: boolean) => void;
}

/** The small segmented switch used in the result header (Indent, Schema mode, List · Side by side). */
export function OptionSeg<T extends string>({
    ariaLabel,
    items,
    value,
    onChange,
}: {
    ariaLabel: string;
    items: SegmentedItem<T>[];
    value: T;
    onChange: (v: T) => void;
}) {
    return (
        <Segmented
            variant="options"
            ariaLabel={ariaLabel}
            items={items}
            value={value}
            onChange={onChange}
        />
    );
}

const Check = ({
    checked,
    onChange,
    label,
    title,
}: {
    checked: boolean;
    onChange: (v: boolean) => void;
    label: string;
    title: string;
}) => (
    <label className="flex cursor-pointer items-center gap-1.5" title={title}>
        <Checkbox checked={checked} onCheckedChange={(c) => onChange(c === true)} />
        <span>{label}</span>
    </label>
);

const INDENTS: SegmentedItem<string>[] = [
    { value: '2', label: '2' },
    { value: '4', label: '4' },
    { value: 'tab', label: 'Tab' },
];
const SPACE_INDENTS = INDENTS.filter((i) => i.value !== 'tab');

/** CSV delimiters as short marks (the name is the tooltip): , ; Tab | */
const DELIMITER_ITEMS: SegmentedItem<CsvDelimiter>[] = CSV_DELIMITERS.map((d) => ({
    value: d,
    label: d === '\t' ? 'Tab' : d,
    title: DELIMITER_NAMES[d],
}));
const READ_DELIMITERS: SegmentedItem<CsvDelimiterOption>[] = [
    { value: 'auto', label: 'Auto', title: 'Detect it from the text' },
    ...DELIMITER_ITEMS,
];

/** TypeScript's root type name: typing stays free, an empty name falls back to "Root". */
function TypeNameField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
    const [raw, setRaw] = useState(value);
    // A change from outside (e.g. Undo) replaces the text; what the person is typing stays as typed
    const [seen, setSeen] = useState(value);
    if (value !== seen) {
        setSeen(value);
        if ((raw.trim() || 'Root') !== value) setRaw(value);
    }
    return (
        <label className="flex items-center gap-2">
            <span className="text-slate-500 dark:text-slate-400">Type name</span>
            <input
                value={raw}
                onChange={(e) => {
                    setRaw(e.target.value);
                    onChange(e.target.value.trim() || 'Root');
                }}
                className="h-7 w-28 rounded-md border border-slate-200 bg-white px-2 font-mono focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30 focus:outline-none dark:border-white/10 dark:bg-zinc-800"
            />
        </label>
    );
}

/** JSON Query's JSONPath: what is typed stays as typed; what is wrong shows in red under it. */
function QueryField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
    const error = jsonPathError(value);
    return (
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <label className="flex min-w-0 items-center gap-2">
                <span className="text-slate-500 dark:text-slate-400">JSONPath</span>
                <input
                    value={value}
                    spellCheck={false}
                    autoComplete="off"
                    aria-invalid={!!error}
                    placeholder="$.store.book[?(@.price < 10)].title"
                    onChange={(e) => onChange(e.target.value)}
                    className={cn(
                        'h-7 min-w-0 flex-1 rounded-md border border-slate-200 bg-white px-2 font-mono focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30 focus:outline-none sm:w-80 sm:flex-none dark:border-white/10 dark:bg-zinc-800',
                        error && 'border-rose-300 dark:border-rose-500/40',
                    )}
                />
            </label>
            <FieldError message={error} />
        </span>
    );
}

const linkBtn =
    'inline-flex items-center gap-1 font-medium text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white';

/** The small settings each task has, shown inline in the result header. Null when the task has none. */
export function TaskOptionsBar({
    task,
    options,
    setOption,
    wrap,
    onWrapChange,
}: TaskOptionsBarProps) {
    switch (task) {
        case 'json-sort-keys':
        case 'json-flatten':
        case 'json-unflatten':
            return <IndentControl options={options} setOption={setOption} />;
        case 'json-to-sql':
            return (
                <InsertControls
                    options={options.insert}
                    set={(key, value) => setOption('insert', { ...options.insert, [key]: value })}
                />
            );
        case 'format':
            return (
                <>
                    <IndentControl options={options} setOption={setOption} />
                    <Check
                        checked={options.sortKeys}
                        onChange={(v) => setOption('sortKeys', v)}
                        label="Sort keys"
                        title="Sort object keys alphabetically"
                    />
                </>
            );
        case 'json-query':
            return (
                <QueryField value={options.jsonPath} onChange={(v) => setOption('jsonPath', v)} />
            );
        case 'typescript':
            return (
                <TypeNameField
                    value={options.rootName}
                    onChange={(v) => setOption('rootName', v)}
                />
            );
        case 'json-code':
            return (
                <>
                    <CodeLanguageControl options={options} setOption={setOption} />
                    {options.codeLanguage === 'typescript' && (
                        <>
                            <OptionSeg
                                ariaLabel="Declaration"
                                value={options.tsStyle ?? 'interface'}
                                onChange={(value) => setOption('tsStyle', value)}
                                items={[
                                    { value: 'interface', label: 'Interface' },
                                    { value: 'type', label: 'Type alias' },
                                ]}
                            />
                            <label className="flex items-center gap-2 text-xs">
                                <input
                                    type="checkbox"
                                    checked={options.tsReadonly ?? false}
                                    onChange={(event) =>
                                        setOption('tsReadonly', event.target.checked)
                                    }
                                />{' '}
                                Readonly
                            </label>
                        </>
                    )}
                    {options.codeLanguage === 'python' && (
                        <OptionSeg
                            ariaLabel="Python model"
                            value={options.pythonStyle ?? 'dataclass'}
                            onChange={(value) => setOption('pythonStyle', value)}
                            items={[
                                { value: 'dataclass', label: 'Dataclass' },
                                { value: 'pydantic', label: 'Pydantic' },
                            ]}
                        />
                    )}
                    <TypeNameField
                        value={options.rootName}
                        onChange={(v) => setOption('rootName', v)}
                    />
                </>
            );
        case 'schema':
            return (
                <OptionSeg
                    ariaLabel="schemaMode"
                    items={[
                        { value: 'generate', label: 'Create from data' },
                        { value: 'check', label: 'Check against schema' },
                    ]}
                    value={options.schemaMode}
                    onChange={(v) => setOption('schemaMode', v)}
                />
            );
        case 'md-to-html':
        case 'md-preview':
            return <MarkdownControls html={task === 'md-to-html'} />;
        case 'tree':
        case 'xml-tree':
        case 'yaml-tree':
        case 'toml-tree':
            return <TreeControls />;
        case 'css-format':
        case 'html-format':
        case 'js-format':
        case 'xml-format':
        case 'xml-to-json':
        case 'yaml-to-json':
        case 'toml-to-json':
        case 'env-to-json':
            return <IndentControl options={options} setOption={setOption} />;
        case 'yaml-format':
        case 'yaml-from-json':
            return <IndentControl options={options} setOption={setOption} allowTab={false} />;
        case 'csv':
            return (
                <span
                    className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400"
                    title="Each item in the list becomes a row. Nested fields become columns like customer.name."
                >
                    <HugeiconsIcon icon={InformationCircleIcon} size={12} />1 item = 1 row
                </span>
            );
        // The delimiter to read with is one CSV setting: picked here, used by every CSV task
        case 'csv-table':
        case 'csv-validate':
            return <DelimiterControl options={options} setOption={setOption} />;
        case 'csv-to-json':
            return <IndentControl options={options} setOption={setOption} />;
        case 'csv-format':
            return (
                <>
                    <DelimiterControl options={options} setOption={setOption} />
                    <OutputDelimiterControl options={options} setOption={setOption} />
                    <Check
                        label="Trim cells"
                        title="Remove whitespace at both ends of each cell"
                        checked={options.csvTrim}
                        onChange={(value) => setOption('csvTrim', value)}
                    />
                    <OptionSeg
                        ariaLabel="Line endings"
                        items={[
                            { value: 'lf', label: 'LF' },
                            { value: 'crlf', label: 'CRLF' },
                        ]}
                        value={options.csvLineEndings}
                        onChange={(value) => setOption('csvLineEndings', value)}
                    />
                </>
            );
        case 'csv-from-json':
            return <OutputDelimiterControl options={options} setOption={setOption} />;
        // SQL: the dialect is read by every SQL task; Format also sets keyword case (2-space indent, as before)
        case 'sql-format':
            return (
                <>
                    <DialectControl options={options} setOption={setOption} />
                    <OptionSeg
                        ariaLabel="keyword case"
                        items={KEYWORD_CASES}
                        value={options.keywordCase ?? 'upper'}
                        onChange={(v) => setOption('keywordCase', v)}
                    />
                </>
            );
        // ---------- Encode & decode ----------
        case 'b64-encode':
            return (
                <Check
                    checked={!!options.b64UrlSafe}
                    onChange={(v) => setOption('b64UrlSafe', v)}
                    label="URL-safe"
                    title="Use - and _ instead of + and /, without = padding (for addresses and file names)"
                />
            );
        case 'b64-from-file':
            return (
                <OptionSeg
                    ariaLabel="output"
                    items={[
                        { value: 'base64', label: 'Base64', title: 'The Base64 text alone' },
                        {
                            value: 'dataurl',
                            label: 'Data URL',
                            title: 'data:…;base64,… — ready for HTML and CSS',
                        },
                    ]}
                    value={options.b64Output ?? 'base64'}
                    onChange={(v) => setOption('b64Output', v)}
                />
            );
        case 'url-encode':
            return (
                <OptionSeg<UrlMode>
                    ariaLabel="encode as"
                    items={[
                        {
                            value: 'component',
                            label: 'Value',
                            title: 'encodeURIComponent — for one query value: also encodes / ? & =',
                        },
                        {
                            value: 'uri',
                            label: 'Full URL',
                            title: 'encodeURI — for a whole address: keeps / ? & = as they are',
                        },
                    ]}
                    value={options.urlMode ?? 'component'}
                    onChange={(v) => setOption('urlMode', v)}
                />
            );
        case 'html-encode':
            return (
                <OptionSeg<EntityMode>
                    ariaLabel="entities"
                    items={ENTITY_MODES.map((m) => ({
                        value: m.value,
                        label:
                            m.value === 'named'
                                ? 'Named'
                                : m.value === 'decimal'
                                  ? '&#…;'
                                  : '&#x…;',
                        title: m.label,
                    }))}
                    value={options.entityMode ?? 'named'}
                    onChange={(v) => setOption('entityMode', v)}
                />
            );
        case 'uni-lookup':
            return (
                <GroupControl
                    options={options}
                    setOption={setOption}
                    groups={UNICODE_CATEGORIES.filter((c) => c !== 'all')}
                    all="All categories"
                />
            );
        case 'emoji-browse':
            return (
                <>
                    <GroupControl
                        options={options}
                        setOption={setOption}
                        groups={EMOJI_CATEGORIES}
                        all="All emoji"
                    />
                    <OptionSeg
                        ariaLabel="skin tone"
                        items={SKIN_TONE_CHOICES.map((t) => ({ ...t }))}
                        value={options.skinTone ?? 'default'}
                        onChange={(v) => setOption('skinTone', v)}
                    />
                </>
            );
        case 'fancy-generate':
        case 'fancy-chars':
            return (
                <GroupControl
                    options={options}
                    setOption={setOption}
                    groups={FANCY_GROUPS}
                    all="All styles"
                />
            );
        case 'leet-encode':
        case 'leet-chars':
            return (
                <GroupControl
                    options={options}
                    setOption={setOption}
                    groups={LEET_GROUPS}
                    all="All levels"
                />
            );
        case 'art-generate':
        case 'art-styles':
            return (
                <GroupControl
                    options={options}
                    setOption={setOption}
                    groups={ART_GROUPS}
                    all="All styles"
                />
            );
        case 'text-case':
            return <CaseControl options={options} setOption={setOption} />;
        case 'text-sort-lines':
        case 'text-shuffle-lines':
        case 'text-repeated-phrases':
        case 'text-analyze':
        case 'text-reading-time':
            return <TextOperationControls task={task} options={options} setOption={setOption} />;
        case 'text-ai-clean':
            return <CleanControl options={options} setOption={setOption} ai />;
        case 'text-clean':
            return <CleanControl options={options} setOption={setOption} />;
        case 'sql-minify':
            return <DialectControl options={options} setOption={setOption} />;
        case 'compare':
        case 'xml-compare':
        case 'yaml-compare':
        case 'toml-compare':
        case 'env-compare':
        case 'csv-compare':
        case 'sql-compare':
        case 'css-compare':
        case 'html-compare':
        case 'js-compare':
        case 'text-diff':
        case 'md-compare': {
            const xml = task === 'xml-compare';
            const csv = task === 'csv-compare';
            // SQL and Markdown compare lines: spacing (not order) is what to ignore
            const lines = [
                'sql-compare',
                'md-compare',
                'css-compare',
                'html-compare',
                'js-compare',
                'text-diff',
            ].includes(task);
            return (
                <>
                    {lines ? (
                        <Check
                            checked={!!options.compare.ignoreSpace}
                            onChange={(v) =>
                                setOption('compare', { ...options.compare, ignoreSpace: v })
                            }
                            label="Ignore spacing"
                            title="Indentation, extra spaces and blank lines don’t count"
                        />
                    ) : (
                        <Check
                            checked={options.compare.ignoreOrder}
                            onChange={(v) =>
                                setOption('compare', { ...options.compare, ignoreOrder: v })
                            }
                            label={
                                xml
                                    ? 'Ignore element order'
                                    : csv
                                      ? 'Ignore column order'
                                      : 'Ignore key order'
                            }
                            title={
                                xml
                                    ? 'Treat <a/><b/> and <b/><a/> as the same'
                                    : csv
                                      ? 'Treat name,qty and qty,name as the same'
                                      : 'Treat {a,b} and {b,a} as the same'
                            }
                        />
                    )}
                    <Check
                        checked={options.compare.ignoreCase}
                        onChange={(v) =>
                            setOption('compare', { ...options.compare, ignoreCase: v })
                        }
                        label="Ignore case"
                        title="Treat “Ada” and “ada” as the same"
                    />
                    {onWrapChange && (
                        <Check
                            checked={!!wrap}
                            onChange={onWrapChange}
                            label="Wrap lines"
                            title="Wrap long lines in Side by side (hides the line numbers)"
                        />
                    )}
                    <ChangeNav />
                </>
            );
        }
        default:
            return null;
    }
}

/** Tasks that show settings in the result header. */
export const hasTaskOptions = (task: TaskId) =>
    [
        'format',
        'typescript',
        'json-code',
        'json-query',
        'schema',
        'tree',
        'md-to-html',
        'md-preview',
        'csv',
        'compare',
        'xml-format',
        'xml-to-json',
        'xml-tree',
        'xml-compare',
        'yaml-format',
        'yaml-tree',
        'yaml-to-json',
        'yaml-from-json',
        'yaml-compare',
        'toml-tree',
        'toml-to-json',
        'toml-compare',
        'env-to-json',
        'env-compare',
        'csv-table',
        'csv-format',
        'csv-validate',
        'csv-to-json',
        'csv-from-json',
        'csv-compare',
        'sql-format',
        'sql-minify',
        'sql-compare',
        'md-compare',
        'css-format',
        'css-compare',
        'html-format',
        'html-compare',
        'js-format',
        'js-compare',
        'text-case',
        'text-sort-lines',
        'text-shuffle-lines',
        'text-repeated-phrases',
        'text-analyze',
        'text-reading-time',
        'text-clean',
        'text-ai-clean',
        'text-diff',
        'b64-encode',
        'b64-from-file',
        'url-encode',
        'html-encode',
        'uni-lookup',
        'emoji-browse',
        'fancy-generate',
        'fancy-chars',
        'leet-encode',
        'leet-chars',
        'art-generate',
        'art-styles',
    ].includes(task);

function TextOperationControls({ task, options, setOption }: TaskOptionsBarProps) {
    const settings = options.textSettings;
    const change = (patch: Partial<TextSettings>) =>
        setOption('textSettings', { ...settings, ...patch });
    if (task === 'text-shuffle-lines')
        return (
            <Button
                variant="outline"
                size="sm"
                onClick={() => {
                    const [seed] = crypto.getRandomValues(new Uint32Array(1));
                    change({ seed });
                }}
            >
                Shuffle again
            </Button>
        );
    if (task === 'text-sort-lines')
        return (
            <div className="flex items-center gap-2">
                <Select
                    value={settings.order}
                    onValueChange={(order) => change({ order: order as TextSortOrder })}
                >
                    <SelectTrigger className="h-8 pr-7 pl-2 text-xs" aria-label="Sort method">
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        {TEXT_SORT_ORDERS.map((order) => (
                            <SelectItem key={order} value={order} className="capitalize">
                                {order}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
                <Check
                    checked={settings.descending}
                    onChange={(descending) => change({ descending })}
                    label="Descending"
                    title="Reverse the sort order"
                />
            </div>
        );
    const selectNumber = (
        key: 'phraseLength' | 'readingSpeed' | 'speakingSpeed',
        label: string,
        choices: number[],
    ) => (
        <Select
            value={String(settings[key])}
            onValueChange={(value) => change({ [key]: Number(value) })}
        >
            <SelectTrigger className="h-8 pr-7 pl-2 text-xs" aria-label={label} title={label}>
                <SelectValue />
            </SelectTrigger>
            <SelectContent>
                {choices.map((value) => (
                    <SelectItem key={value} value={String(value)}>
                        {key === 'readingSpeed' && 'Read '}
                        {key === 'speakingSpeed' && 'Speak '}
                        {value} {key === 'phraseLength' ? 'words' : 'wpm'}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
    if (task === 'text-repeated-phrases')
        return selectNumber('phraseLength', 'Phrase length', [2, 3, 4, 5, 6]);
    return (
        <div className="flex items-center gap-2">
            <span className="sr-only">Reading and speaking speeds</span>
            {selectNumber('readingSpeed', 'Reading speed', [100, 150, 200, 250, 300, 400])}
            {selectNumber('speakingSpeed', 'Speaking speed', [90, 110, 130, 150, 180, 200])}
        </div>
    );
}

/** Indent 2 · 4 · Tab (Format, and XML → JSON). YAML indents with spaces only. */
function IndentControl({
    options,
    setOption,
    allowTab = true,
}: Pick<TaskOptionsBarProps, 'options' | 'setOption'> & { allowTab?: boolean }) {
    return (
        <span className="flex items-center gap-2">
            <span className="text-slate-500 dark:text-slate-400">Indent</span>
            <OptionSeg
                ariaLabel="indent"
                items={allowTab ? INDENTS : SPACE_INDENTS}
                value={!allowTab && options.indent === 'tab' ? '2' : String(options.indent)}
                onChange={(v) => setOption('indent', (v === 'tab' ? 'tab' : Number(v)) as Indent)}
            />
        </span>
    );
}

/** CSV: the delimiter to read with (Auto detects it). */
function DelimiterControl({
    options,
    setOption,
}: Pick<TaskOptionsBarProps, 'options' | 'setOption'>) {
    return (
        <span className="flex items-center gap-2">
            <span className="text-slate-500 dark:text-slate-400">Delimiter</span>
            <OptionSeg
                ariaLabel="delimiter"
                items={READ_DELIMITERS}
                value={options.csvDelimiter ?? 'auto'}
                onChange={(v) => setOption('csvDelimiter', v)}
            />
        </span>
    );
}

/** CSV: the delimiter to write with (Format, From JSON). Tab gives TSV. */
function OutputDelimiterControl({
    options,
    setOption,
}: Pick<TaskOptionsBarProps, 'options' | 'setOption'>) {
    return (
        <span className="flex items-center gap-2">
            <span className="text-slate-500 dark:text-slate-400">Separate with</span>
            <OptionSeg
                ariaLabel="output delimiter"
                items={DELIMITER_ITEMS}
                value={options.csvOutput ?? ','}
                onChange={(v) => setOption('csvOutput', v)}
            />
        </span>
    );
}

const KEYWORD_CASES: SegmentedItem<KeywordCase>[] = [
    { value: 'upper', label: 'ABC', title: 'Keywords in capitals: SELECT' },
    { value: 'lower', label: 'abc', title: 'Keywords in lower case: select' },
    { value: 'preserve', label: 'Keep', title: 'Keep keywords as written' },
];

/** Which group of styles (or category of characters) to show. One setting per tool. */
function GroupControl({
    options,
    setOption,
    groups,
    all,
}: Pick<TaskOptionsBarProps, 'options' | 'setOption'> & {
    groups: readonly string[];
    all: string;
}) {
    const value = options.group && groups.includes(options.group) ? options.group : 'all';
    return (
        <Select value={value} onValueChange={(v) => setOption('group', v)}>
            <SelectTrigger aria-label="Group" className="h-8 pr-9 pl-3 text-xs">
                <SelectValue />
            </SelectTrigger>
            <SelectContent>
                <SelectItem value="all">{all}</SelectItem>
                {groups.map((g) => (
                    <SelectItem key={g} value={g}>
                        {g}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
}

/** Code types: the language to write them in. */
function CodeLanguageControl({
    options,
    setOption,
}: Pick<TaskOptionsBarProps, 'options' | 'setOption'>) {
    return (
        <Select
            value={options.codeLanguage ?? 'go'}
            onValueChange={(v) => setOption('codeLanguage', v as CodeLanguage)}
        >
            <SelectTrigger aria-label="Language" className="h-8 pr-9 pl-3 text-xs">
                <SelectValue />
            </SelectTrigger>
            <SelectContent>
                {CODE_LANGUAGES.map((l) => (
                    <SelectItem key={l.value} value={l.value}>
                        {l.label}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
}

/** SQL: the dialect to read and format in. */
function DialectControl({
    options,
    setOption,
}: Pick<TaskOptionsBarProps, 'options' | 'setOption'>) {
    return (
        <Select
            value={options.sqlDialect ?? 'sql'}
            onValueChange={(v) => setOption('sqlDialect', v as SqlDialect)}
        >
            <SelectTrigger aria-label="SQL dialect" className="h-8 pr-9 pl-3 text-xs">
                <SelectValue />
            </SelectTrigger>
            <SelectContent>
                {SQL_DIALECTS.map((d) => (
                    <SelectItem key={d.value} value={d.value}>
                        {d.label}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
}

/**
 * ↑ ↓ through the differences: each changed block in Side by side, each change in the list.
 * Reads the result on click, so it always walks what is on screen.
 */
/** The diff's change marks, one stop per changed line (Side by side marks both columns). */
function changeStops() {
    const marks = [...document.querySelectorAll<HTMLElement>('#panes [data-diff]')];
    return [
        ...new Map(
            marks
                .sort((x, y) => x.getBoundingClientRect().top - y.getBoundingClientRect().top)
                .map((el) => [el.dataset.diff, el]),
        ).values(),
    ];
}

function ChangeNav() {
    const [at, setAt] = useState<{ index: number; count: number }>();
    // The count is there before stepping: recounted whenever the result's rows change
    const [count, setCount] = useState(0);
    useEffect(() => {
        const recount = () => setCount(changeStops().length);
        recount();
        const observer = new MutationObserver(recount);
        observer.observe(document.getElementById('panes') ?? document.body, {
            childList: true,
            subtree: true,
        });
        return () => observer.disconnect();
    }, []);
    function go(step: number) {
        const stops = changeStops();
        if (!stops.length) return setAt({ index: -1, count: 0 });
        const index =
            at && at.count === stops.length
                ? (at.index + step + stops.length) % stops.length
                : step > 0
                  ? 0
                  : stops.length - 1;
        stops[index].scrollIntoView({ block: 'center', behavior: 'smooth' });
        stops[index].animate?.(
            [
                { outline: '2px solid var(--color-brand, #16a34a)' },
                { outline: '2px solid transparent' },
            ],
            { duration: 900 },
        );
        setAt({ index, count: stops.length });
    }
    return (
        <span className="ml-auto flex items-center gap-1">
            <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Previous change"
                onClick={() => go(-1)}
            >
                <HugeiconsIcon icon={ArrowUp01Icon} size={15} />
            </Button>
            <Button variant="ghost" size="icon-sm" aria-label="Next change" onClick={() => go(1)}>
                <HugeiconsIcon icon={ArrowDown01Icon} size={15} />
            </Button>
            <span aria-live="polite" className="text-xs whitespace-nowrap tabular-nums">
                {!count
                    ? 'No changes'
                    : at && at.count === count && at.index >= 0
                      ? `Change ${at.index + 1} of ${count}`
                      : `${count} ${count === 1 ? 'change' : 'changes'}`}
            </span>
        </span>
    );
}

/** The tree explorer's strip: Find, Tree · Raw · Table, Expand / Collapse, the selected path. */
function TreeControls() {
    const setTreeOpen = useUiStore((s) => s.setTreeOpen);
    const find = useUiStore((s) => s.treeFind);
    const setFind = useUiStore((s) => s.setTreeFind);
    const mode = useUiStore((s) => s.treeMode);
    const setMode = useUiStore((s) => s.setTreeMode);
    const selected = useUiStore((s) => s.treeSelected);
    return (
        <>
            <input
                type="search"
                aria-label="Find key or value"
                placeholder="Find key or value"
                value={find}
                onChange={(e) => setFind(e.target.value)}
                className="h-8 w-48 shrink-0 rounded-md border border-line bg-surface px-2.5 text-xs outline-none focus-visible:border-brand"
            />
            <Segmented
                variant="spec"
                ariaLabel="View"
                className="shrink-0"
                value={mode}
                onChange={setMode}
                items={[
                    { value: 'tree', label: 'Tree' },
                    { value: 'raw', label: 'Raw' },
                    { value: 'table', label: 'Table' },
                ]}
            />
            {mode === 'tree' && (
                <>
                    <button type="button" className={linkBtn} onClick={() => setTreeOpen(true)}>
                        <HugeiconsIcon icon={ArrowDown01Icon} size={12} />
                        Expand
                    </button>
                    <button type="button" className={linkBtn} onClick={() => setTreeOpen(false)}>
                        <HugeiconsIcon icon={ArrowUp01Icon} size={12} />
                        Collapse
                    </button>
                </>
            )}
            {selected && (
                <code className="truncate rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[11px] text-subtle">
                    {selected}
                </code>
            )}
        </>
    );
}

/** Text tools Change case: the case to convert each line to. */
function CaseControl({ options, setOption }: Pick<TaskOptionsBarProps, 'options' | 'setOption'>) {
    return (
        <Select
            value={options.textCase ?? 'title'}
            onValueChange={(v) => setOption('textCase', v as TextCase)}
        >
            <SelectTrigger
                aria-label="Case"
                className="h-8 bg-transparent pr-9 pl-3 text-xs data-[state=open]:shadow-none! dark:bg-transparent"
            >
                <SelectValue />
            </SelectTrigger>
            <SelectContent className="shadow-none">
                {TEXT_CASES.map((c) => (
                    <SelectItem
                        key={c.value}
                        value={c.value}
                        className="data-[state=checked]:data-highlighted:bg-transparent dark:data-[state=checked]:data-highlighted:bg-transparent"
                    >
                        {c.label}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
}

/** Text tools Clean up: which steps to apply, in a menu (eight checkboxes don't fit a header). */
function CleanControl({
    options,
    setOption,
    ai = false,
}: Pick<TaskOptionsBarProps, 'options' | 'setOption'> & { ai?: boolean }) {
    const steps: readonly string[] = ai ? options.aiClean : options.textClean;
    const change = (step: string, on: boolean) => {
        const selected = (value: string) => (value === step ? on : steps.includes(value));
        if (ai) setOption('aiClean', AI_CLEAN_STEPS.map((s) => s.value).filter(selected));
        else setOption('textClean', CLEAN_STEPS.map((s) => s.value).filter(selected));
    };
    return (
        <Popover>
            <PopoverTrigger
                aria-label="Clean-up steps"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:border-slate-300 dark:border-white/15 dark:bg-transparent dark:text-slate-200"
            >
                Steps
                <span className="rounded-full bg-brand-50 px-1.5 text-[11px] text-brand-700 tabular-nums dark:bg-brand-500/10 dark:text-brand-300">
                    {steps.length}
                </span>
                <HugeiconsIcon icon={ArrowDown01Icon} size={12} className="text-slate-400" />
            </PopoverTrigger>
            <PopoverContent align="end" className="w-64 p-2">
                <p className="px-2 pt-1 pb-2 text-xs text-slate-500 dark:text-slate-400">
                    Applied top to bottom
                </p>
                <div className="grid gap-0.5">
                    {(ai ? AI_CLEAN_STEPS : CLEAN_STEPS).map((s) => (
                        <label
                            key={s.value}
                            title={s.title}
                            className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-slate-50 dark:hover:bg-white/5"
                        >
                            <Checkbox
                                checked={steps.includes(s.value)}
                                onCheckedChange={(c) => change(s.value, c === true)}
                            />
                            {s.label}
                        </label>
                    ))}
                </div>
            </PopoverContent>
        </Popover>
    );
}

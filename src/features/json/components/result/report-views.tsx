import {
    AlertCircleIcon,
    CheckmarkCircle02Icon,
    DivideSignIcon,
    GridTableIcon,
    LayoutTable01Icon,
    File02Icon,
    TextIcon,
    CodeIcon,
    HierarchySquare01Icon,
    Key01Icon,
    Layers01Icon,
    Search01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useMemo, useState } from 'react';

import {
    type CsvStats,
    DELIMITER_NAMES,
    formatBytes,
    type HtmlReport,
    type InspectReport,
    type XmlStats,
} from '../../engine';
import { StatCard, SuccessBanner } from './stat-card';

/** Validate: a clear "valid" message plus a few useful facts (JSON, or data read from YAML). */
export function ValidateView({
    report,
    noun = 'JSON',
    onCheckSchema,
}: {
    report: InspectReport;
    noun?: string;
    onCheckSchema?: () => void;
}) {
    return (
        <div className="p-5">
            <SuccessBanner
                icon={CheckmarkCircle02Icon}
                title={`This is valid ${noun}`}
                body="No syntax errors found. Ready to use."
            />
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <StatCard label="Top level" value={report.rootType} icon={Layers01Icon} />
                <StatCard label="Fields" value={report.keys} icon={Key01Icon} />
                <StatCard label="Nesting depth" value={report.depth} icon={HierarchySquare01Icon} />
                <StatCard label="Size" value={formatBytes(report.bytes)} icon={File02Icon} />
            </div>
            {onCheckSchema && (
                <p className="mt-5 text-sm text-slate-500 dark:text-slate-400">
                    Need stricter rules (required fields, allowed values)?{' '}
                    <button
                        type="button"
                        onClick={onCheckSchema}
                        className="font-medium text-brand-600 hover:underline dark:text-brand-400"
                    >
                        Check it against a schema
                    </button>
                    .
                </p>
            )}
        </div>
    );
}

/** XML Validate: the same "valid" banner and facts, about elements and attributes. */
export function XmlValidateView({ stats, size }: { stats: XmlStats; size: string }) {
    return (
        <div className="p-5">
            <SuccessBanner
                icon={CheckmarkCircle02Icon}
                title="This is valid XML"
                body={`Well-formed, with one root element <${stats.root}>. No syntax errors found.`}
            />
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <StatCard label="Elements" value={stats.elements} icon={Layers01Icon} />
                <StatCard label="Attributes" value={stats.attributes} icon={Key01Icon} />
                <StatCard label="Nesting depth" value={stats.depth} icon={HierarchySquare01Icon} />
                <StatCard label="Size" value={size} icon={File02Icon} />
            </div>
            <p className="mt-5 text-sm text-slate-500 dark:text-slate-400">
                {stats.hasDeclaration
                    ? 'Starts with an XML declaration'
                    : 'No XML declaration (<?xml … ?>) — optional'}
                {stats.comments
                    ? ` · ${stats.comments} comment${stats.comments === 1 ? '' : 's'}`
                    : ''}
                .
            </p>
        </div>
    );
}

/** JavaScript Validate: the "valid" banner and the script's size. */
export function JsValidateView({
    lines,
    chars,
    size,
}: {
    lines: number;
    chars: number;
    size: string;
}) {
    return (
        <div className="p-5">
            <SuccessBanner
                icon={CheckmarkCircle02Icon}
                title="This is valid JavaScript"
                body="It parses as a JavaScript module: no syntax errors found."
            />
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                <StatCard label="Lines" value={lines} icon={TextIcon} />
                <StatCard label="Characters" value={chars} icon={CodeIcon} />
                <StatCard label="Size" value={size} icon={File02Icon} />
            </div>
        </div>
    );
}

/** CSV Validate: the "valid" banner, the table's size, and rows whose cell count is off. */
export function CsvValidateView({ stats, size }: { stats: CsvStats; size: string }) {
    const extra = stats.unevenCount - stats.uneven.length;
    return (
        <div className="p-5">
            <SuccessBanner
                icon={CheckmarkCircle02Icon}
                title={
                    stats.unevenCount || stats.duplicateHeaders?.length
                        ? 'CSV parsed with warnings'
                        : 'This is valid CSV'
                }
                body={`${DELIMITER_NAMES[stats.delimiter]}-separated, with the column names in the first row. Every quote is closed.`}
            />
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <StatCard label="Rows" value={stats.rows} icon={LayoutTable01Icon} />
                <StatCard label="Columns" value={stats.columns} icon={GridTableIcon} />
                <StatCard label="Empty cells" value={stats.emptyCells} icon={DivideSignIcon} />
                <StatCard label="Size" value={size} icon={File02Icon} />
            </div>
            {!!stats.duplicateHeaders?.length && (
                <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
                    Duplicate header names · {stats.duplicateHeaders.join(', ')}
                </div>
            )}
            {stats.unevenCount > 0 ? (
                <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
                    <p className="flex items-center gap-2 font-semibold">
                        <HugeiconsIcon icon={AlertCircleIcon} size={16} />
                        {stats.unevenCount} row{stats.unevenCount === 1 ? ' has' : 's have'} a
                        different number of cells than the header
                    </p>
                    <ul className="mt-2 space-y-0.5 pl-6 text-amber-700 dark:text-amber-300">
                        {stats.uneven.map((u) => (
                            <li key={u.line}>
                                Line {u.line}: {u.cells} cell{u.cells === 1 ? '' : 's'}
                            </li>
                        ))}
                        {extra > 0 && <li>…and {extra} more</li>}
                    </ul>
                    <p className="mt-2 text-amber-700 dark:text-amber-300">
                        Missing cells are read as empty; extra cells get their own column.
                    </p>
                </div>
            ) : (
                <p className="mt-5 text-sm text-slate-500 dark:text-slate-400">
                    Every row has {stats.columns} cell{stats.columns === 1 ? '' : 's'}, like the
                    header.
                </p>
            )}
        </div>
    );
}

/** Inspect: shape, counts by type and every path, with a filter. */
export function InspectView({ report }: { report: InspectReport }) {
    const [q, setQ] = useState('');
    const query = q.trim().toLowerCase();
    const paths = useMemo(
        () =>
            query ? report.paths.filter((p) => p.path.toLowerCase().includes(query)) : report.paths,
        [query, report.paths],
    );
    return (
        <div className="p-5">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <StatCard
                    label="Top level"
                    value={`${report.rootType} · ${report.topLevel}`}
                    icon={Layers01Icon}
                />
                <StatCard label="Total fields" value={report.keys} icon={Key01Icon} />
                <StatCard label="Nesting depth" value={report.depth} icon={HierarchySquare01Icon} />
                <StatCard
                    label="Size (minified)"
                    value={`${formatBytes(report.bytes)} (${formatBytes(report.minBytes)})`}
                    icon={File02Icon}
                />
            </div>
            <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
                Values by type:{' '}
                {Object.entries(report.counts)
                    .filter(([, n]) => n)
                    .map(([k, n]) => (
                        <span key={k} className="mr-2 whitespace-nowrap">
                            <strong className="text-slate-700 dark:text-slate-200">{n}</strong> {k}
                        </span>
                    ))}
            </p>
            <div className="mt-4 flex items-center gap-2">
                <label className="relative flex-1">
                    <span className="sr-only">Filter paths</span>
                    <HugeiconsIcon
                        icon={Search01Icon}
                        size={16}
                        className="absolute top-1/2 left-2.5 -translate-y-1/2 text-slate-400"
                    />
                    <input
                        value={q}
                        onChange={(e) => setQ(e.target.value)}
                        placeholder="Filter paths, e.g. items or email"
                        className="h-9 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-8 text-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30 focus:outline-none dark:border-white/10 dark:bg-zinc-800"
                    />
                </label>
            </div>
            <table className="mt-3 w-full text-left text-sm">
                <thead>
                    <tr className="text-xs text-slate-500 dark:text-slate-400">
                        <th className="pb-2 font-medium">Path</th>
                        <th className="pb-2 font-medium">Type</th>
                        <th className="pb-2 font-medium">Value</th>
                    </tr>
                </thead>
                <tbody>
                    {paths.map((p) => (
                        <tr key={p.path} className="border-t border-slate-100 dark:border-white/5">
                            <td className="py-1.5 pr-4 font-mono text-xs text-slate-800 dark:text-slate-200">
                                {p.path}
                            </td>
                            <td className="py-1.5 pr-4">
                                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium dark:bg-white/10">
                                    {p.type}
                                </span>
                            </td>
                            <td className="max-w-[16rem] truncate py-1.5 font-mono text-xs text-slate-500 dark:text-slate-400">
                                {p.preview}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

/** HTML Validate: valid, or each problem with its line; then the page's size and shape. */
export function HtmlValidateView({ report, size }: { report: HtmlReport; size: string }) {
    const errors = report.issues.filter((i) => i.severity === 'error');
    const warnings = report.issues.length - errors.length;
    const what = report.document ? 'page' : 'fragment';
    return (
        <div className="p-5">
            {errors.length === 0 ? (
                <SuccessBanner
                    icon={CheckmarkCircle02Icon}
                    title={`This HTML ${what} is well formed`}
                    body={
                        warnings
                            ? `Every tag opens and closes in order. ${warnings} thing${warnings === 1 ? '' : 's'} worth fixing below.`
                            : 'Every tag opens and closes in order, ids are unique and images have alt text.'
                    }
                />
            ) : (
                <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm dark:border-rose-500/30 dark:bg-rose-500/10">
                    <HugeiconsIcon
                        icon={AlertCircleIcon}
                        size={18}
                        className="mt-0.5 shrink-0 text-rose-600 dark:text-rose-300"
                    />
                    <div>
                        <p className="font-semibold text-rose-800 dark:text-rose-200">
                            {errors.length} error{errors.length === 1 ? '' : 's'}
                            {warnings ? ` and ${warnings} warning${warnings === 1 ? '' : 's'}` : ''}
                        </p>
                        <p className="mt-0.5 text-rose-700 dark:text-rose-300">
                            Browsers guess around broken markup, and each guesses differently.
                        </p>
                    </div>
                </div>
            )}
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <StatCard label="Elements" value={report.elements} icon={Layers01Icon} />
                <StatCard label="Nesting depth" value={report.depth} icon={HierarchySquare01Icon} />
                <StatCard label="ids" value={report.ids} icon={Key01Icon} />
                <StatCard label="Size" value={size} icon={File02Icon} />
            </div>
            {report.issues.length > 0 && (
                <ul className="sec-cascade mt-5 divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 dark:divide-white/10 dark:border-white/10">
                    {report.issues.map((issue, i) => (
                        <li key={i} className="sec-row flex items-start gap-3 px-4 py-3 text-sm">
                            <span
                                className={
                                    issue.severity === 'error'
                                        ? 'mt-0.5 shrink-0 rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-700 ring-1 ring-rose-200 ring-inset dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-500/30'
                                        : 'mt-0.5 shrink-0 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700 ring-1 ring-amber-200 ring-inset dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/30'
                                }
                            >
                                {issue.severity === 'error' ? 'Error' : 'Warning'}
                            </span>
                            <div className="min-w-0 flex-1">
                                <p className="font-medium text-slate-900 dark:text-white">
                                    {issue.message}
                                </p>
                                <p className="text-slate-500 dark:text-slate-400">{issue.hint}.</p>
                            </div>
                            <span className="shrink-0 font-mono text-xs text-slate-400 tabular-nums">
                                Line {issue.line}
                            </span>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}

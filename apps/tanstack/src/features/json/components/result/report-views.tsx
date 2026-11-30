import {
    CheckmarkCircle02Icon,
    File02Icon,
    HierarchySquare01Icon,
    Key01Icon,
    Layers01Icon,
    Search01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useMemo, useState } from 'react';

import { formatBytes, type InspectReport, type XmlStats } from '../../engine';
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

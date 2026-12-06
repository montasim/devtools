import { AlertCircleIcon, CheckmarkCircle02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useMemo } from 'react';

import { type Json, parseJson, SAMPLE_SCHEMA, validateAgainstSchema } from '../../engine';
import { SuccessBanner } from './stat-card';

interface SchemaCheckViewProps {
    value: Json;
    schemaText: string;
    /** Omitted on the shared page: the schema is shown read-only. */
    onSchemaChange?: (text: string) => void;
}

/** Schema → "Check against schema": paste a JSON Schema, see every rule your data breaks. */
export function SchemaCheckView({ value, schemaText, onSchemaChange }: SchemaCheckViewProps) {
    const parsed = useMemo(() => parseJson(schemaText), [schemaText]);
    const problems = useMemo(
        () => (parsed.ok ? validateAgainstSchema(value, parsed.value) : []),
        [parsed, value],
    );

    return (
        <div className="flex h-full flex-col">
            <div
                data-guide="schema-paste"
                className="border-b border-slate-200 p-4 dark:border-white/10"
            >
                <label
                    htmlFor="schema-input"
                    className="flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-300"
                >
                    <span>Your schema (JSON Schema)</span>
                    {onSchemaChange && (
                        <button
                            type="button"
                            onClick={() => onSchemaChange(SAMPLE_SCHEMA)}
                            className="font-medium text-brand-600 hover:underline dark:text-brand-400"
                        >
                            Use example schema
                        </button>
                    )}
                </label>
                <textarea
                    id="schema-input"
                    spellCheck={false}
                    value={schemaText}
                    readOnly={!onSchemaChange}
                    onChange={(e) => onSchemaChange?.(e.target.value)}
                    className="mt-2 h-40 w-full rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs leading-5 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30 focus:outline-none dark:border-white/10 dark:bg-white/5"
                />
            </div>
            <div className="flex-1 p-4" aria-live="polite">
                {!parsed.ok && parsed.empty && (
                    <p className="text-sm text-slate-500">
                        Paste a schema above to check your data against it.
                    </p>
                )}
                {!parsed.ok && !parsed.empty && (
                    <p className="flex items-center gap-2 text-sm text-rose-600 dark:text-rose-400">
                        <HugeiconsIcon icon={AlertCircleIcon} size={14} />
                        {!parsed.error.kind &&
                            `The schema itself has an error on line ${parsed.error.line}: `}
                        {parsed.error.message}
                    </p>
                )}
                {parsed.ok && !problems.length && (
                    <SuccessBanner
                        icon={CheckmarkCircle02Icon}
                        title="Your data matches the schema"
                        body="Every rule passes."
                    />
                )}
                {parsed.ok && problems.length > 0 && (
                    <>
                        <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-rose-700 dark:text-rose-300">
                            <HugeiconsIcon icon={AlertCircleIcon} size={18} />
                            {problems.length} problem{problems.length > 1 ? 's' : ''} found
                        </p>
                        <ul className="space-y-2">
                            {problems.map((p, i) => (
                                <li
                                    key={i}
                                    className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm dark:border-rose-500/30 dark:bg-rose-500/10"
                                >
                                    <code className="font-mono text-xs font-semibold text-rose-800 dark:text-rose-200">
                                        {p.path}
                                    </code>{' '}
                                    <span className="text-rose-700 dark:text-rose-300">
                                        {p.message}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </>
                )}
            </div>
        </div>
    );
}

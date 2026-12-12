import { ChatFrame } from '@/features/ai/workspace/chat-views/data-frame';
import type { ChatViewProps } from '@/features/ai/workspace/chat-views/types';
import { ValueRows } from '@/features/utilities/components/kit';

import type { UtilityResult, UtilityTable } from './result';

function Table({ table }: { table: UtilityTable }) {
    return (
        <div
            className="overflow-x-auto border-t border-slate-200 dark:border-white/10"
            tabIndex={0}
            role="region"
            aria-label="Result details"
        >
            <table className="w-full text-start text-sm whitespace-nowrap">
                <thead className="bg-slate-50 dark:bg-white/5">
                    <tr>
                        {table.columns.map((label) => (
                            <th
                                className="px-4 py-2 text-start font-medium"
                                scope="col"
                                key={label}
                            >
                                {label}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/10">
                    {table.rows.map((row, index) => (
                        <tr key={index}>
                            {row.map((value, column) => (
                                <td className="px-4 py-2 font-mono text-xs" key={column}>
                                    {table.columns[column] === 'HEX' && (
                                        <span
                                            aria-hidden="true"
                                            className="mr-2 inline-block size-3 rounded border border-slate-300 align-middle"
                                            style={{ backgroundColor: String(value) }}
                                        />
                                    )}
                                    {value}
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

/**
 * A calculator's result: its value rows, then its schedule or list (colors get a swatch). With
 * `lead`, the first value is the page's one large answer and the rest are its breakdown.
 */
export function UtilityOutput({ output, lead }: { output: UtilityResult; lead?: boolean }) {
    const [first, ...rest] = output.rows;
    return (
        <>
            {lead && first ? (
                <>
                    <div className="border-b border-line px-4 py-5">
                        <div className="text-xs text-subtle">{first.label}</div>
                        <output className="mt-1 block font-mono text-3xl font-semibold break-all">
                            {first.value}
                        </output>
                    </div>
                    {rest.length > 0 && <ValueRows rows={rest} narrow />}
                </>
            ) : (
                <ValueRows rows={output.rows} narrow />
            )}
            {output.table && <Table table={output.table} />}
        </>
    );
}

/** The AI Workspace chat's view of a calculator's result, the same as its page shows. */
export default function UtilityChatView({ data }: ChatViewProps<{ result: UtilityResult }>) {
    return (
        <ChatFrame>
            <UtilityOutput output={data.result} />
        </ChatFrame>
    );
}

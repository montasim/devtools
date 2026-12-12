import { useState } from 'react';

import { InspectorSection, KeyValue } from '@/components/workspace/mode';
import { useUiStore } from '@/stores/ui-store';

import { type Json, typeOf } from '../engine';
import { jsonPathError, queryJsonPath } from '../engine/jsonpath';
import { CopyChip } from './result/cards-view';

const preview = (value: Json) => {
    const text = JSON.stringify(value);
    return text.length > 120 ? text.slice(0, 117) + '…' : text;
};

/**
 * The tree explorer's inspector: the selected node (path, type, value, Copy path) and a JSONPath
 * box that runs against the same data, like the Elements panel of developer tools.
 */
export function TreeInspector({ value }: { value?: Json }) {
    const selected = useUiStore((s) => s.treeSelected);
    const [query, setQuery] = useState('');
    const node =
        value !== undefined && selected && !jsonPathError(selected)
            ? queryJsonPath(value, selected)[0]
            : undefined;
    const error = jsonPathError(query);
    const matches =
        value !== undefined && query.trim() && !error ? queryJsonPath(value, query) : [];
    return (
        <aside
            aria-label="Inspector"
            className="hidden w-[280px] shrink-0 flex-col overflow-y-auto border-l border-line bg-surface @min-[70rem]/workspace:flex"
        >
            <InspectorSection title="Selected">
                {node ? (
                    <>
                        <KeyValue name="Path">
                            <code className="font-mono text-[11.5px] wrap-anywhere">
                                {selected}
                            </code>
                        </KeyValue>
                        <KeyValue name="Type">{typeOf(node.value)}</KeyValue>
                        <KeyValue name="Value">
                            <code className="font-mono text-[11.5px] wrap-anywhere">
                                {preview(node.value)}
                            </code>
                        </KeyValue>
                        <CopyChip text={selected} what="path" iconOnly={false} label="Copy path" />
                    </>
                ) : (
                    <p className="m-0 text-subtle">
                        Select a key in the tree to see its path, type and value.
                    </p>
                )}
            </InspectorSection>
            <InspectorSection title="Query">
                <input
                    aria-label="JSONPath query"
                    placeholder="$.data.orders[*].total"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    className="h-8 w-full rounded-md border border-line bg-surface px-2.5 font-mono text-xs outline-none focus-visible:border-brand"
                />
                {error ? (
                    <p className="m-0 text-danger">{error}</p>
                ) : query.trim() ? (
                    <pre className="m-0 max-h-60 overflow-auto rounded-md bg-surface-2 p-2 font-mono text-[11.5px] whitespace-pre-wrap">
                        {matches.length
                            ? JSON.stringify(
                                  matches.map((m) => m.value),
                                  null,
                                  1,
                              )
                            : 'No matches'}
                    </pre>
                ) : (
                    <p className="m-0 text-subtle">
                        A JSONPath such as $..id lists every match in this data.
                    </p>
                )}
            </InspectorSection>
        </aside>
    );
}

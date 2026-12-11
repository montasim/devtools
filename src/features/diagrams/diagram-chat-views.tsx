import { useEffect, useState } from 'react';

import { ChatFrame } from '@/features/ai/workspace/chat-views/data-frame';
import type { ChatViewProps } from '@/features/ai/workspace/chat-views/types';
import { ToolError } from '@/features/security/components/security-results';
import { WorkSkeleton } from '@/features/security/components/skeletons';

import { errorSummary, renderMermaid, svgDataUrl, type MermaidDiagram } from './mermaid-render';

/** The AI Workspace chat's view of a Mermaid flowchart: the diagram, rendered on the device as the page does. */
export default function MermaidChatView({ input }: ChatViewProps) {
    const [state, setState] = useState<{ diagram?: MermaidDiagram; error?: string }>({});
    useEffect(() => {
        if (!input?.trim()) return;
        let stale = false;
        renderMermaid(input, document.documentElement.classList.contains('dark')).then(
            (diagram) => !stale && setState({ diagram }),
            (cause) => !stale && setState({ error: errorSummary(cause) }),
        );
        return () => {
            stale = true;
        };
    }, [input]);
    if (!input?.trim()) return null;
    return (
        <ChatFrame>
            {state.error ? (
                <div className="p-3">
                    <ToolError message={state.error} />
                </div>
            ) : state.diagram ? (
                <div className="p-4">
                    <img
                        className="mx-auto max-w-full"
                        src={svgDataUrl(state.diagram.svg)}
                        width={state.diagram.width}
                        alt="Rendered Mermaid diagram"
                    />
                </div>
            ) : (
                <WorkSkeleton kind="report" label="Rendering diagram" />
            )}
        </ChatFrame>
    );
}

/** The AI Workspace chat's view of a database diagram: the drawn schema and its counts. */
export function DbDiagramChatView({
    data,
}: ChatViewProps<{ svg: string; tables: number; relationships: number }>) {
    return (
        <ChatFrame>
            <p className="border-b border-slate-200 px-4 py-2 text-xs text-slate-500 dark:border-white/10">
                {data.tables} {data.tables === 1 ? 'table' : 'tables'} · {data.relationships}{' '}
                {data.relationships === 1 ? 'relationship' : 'relationships'}
            </p>
            {data.svg && (
                <div className="p-4">
                    <img
                        className="mx-auto max-w-full"
                        src={svgDataUrl(data.svg)}
                        alt="Database diagram"
                    />
                </div>
            )}
        </ChatFrame>
    );
}

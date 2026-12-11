import { ChatFrame } from '@/features/ai/workspace/chat-views/data-frame';
import type { ChatViewProps } from '@/features/ai/workspace/chat-views/types';
import { Fact, Muted } from '@/features/network/components/facts';

import type { GqlValidation } from './graphql';

/** Whether the query checks out, against what, and each problem with where it is. */
export function Problems({ v }: { v: GqlValidation }) {
    return (
        <div className="sec-cascade">
            <Fact
                label={v.against === 'schema' ? 'Against the schema' : 'Syntax'}
                level={v.valid ? 'good' : 'bad'}
            >
                <p className="text-sm font-medium">
                    {v.valid
                        ? v.against === 'schema'
                            ? 'Valid: every field, argument and variable checks out.'
                            : 'The syntax is right. Add a schema to check the fields too.'
                        : `${v.problems.length} problem${v.problems.length === 1 ? '' : 's'}`}
                </p>
                {v.summary && (
                    <Muted>
                        {[
                            ...v.summary.operations.map((o) => `${o.kind} ${o.name}`),
                            ...v.summary.fragments.map((f) => `fragment ${f}`),
                        ].join(' · ')}
                    </Muted>
                )}
            </Fact>
            {v.problems.map((p, i) => (
                <div
                    key={i}
                    className="sec-row border-b border-slate-100 px-4 py-2 dark:border-white/5"
                >
                    {p.line && (
                        <p className="font-mono text-xs text-slate-500">
                            Line {p.line}, column {p.col}
                        </p>
                    )}
                    <p className="text-sm text-rose-800 dark:text-rose-200">{p.message}</p>
                </div>
            ))}
        </div>
    );
}

/** The AI Workspace chat's view of a GraphQL validation, the same as its page. */
export default function GraphqlChatView({ data }: ChatViewProps<GqlValidation>) {
    return (
        <ChatFrame>
            <Problems v={data} />
        </ChatFrame>
    );
}

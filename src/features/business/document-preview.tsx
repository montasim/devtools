import type { ChatViewProps } from '@/features/ai/workspace/chat-views';
import { ChatFrame } from '@/features/security/components/chat-frame';
import { cn } from '@/lib/utils';

/** The printable document in a sandboxed frame (the document page and the chat). */
export function DocumentPreview({
    title,
    html,
    className,
}: {
    title: string;
    html: string;
    className?: string;
}) {
    return (
        <iframe
            title={title}
            sandbox=""
            srcDoc={html}
            className={cn(
                'w-full rounded-lg border border-slate-200 bg-white dark:border-white/10',
                className,
            )}
        />
    );
}

/** Chat: the document the business endpoint made, as its page previews it. */
export default function DocumentChatView({
    data,
}: ChatViewProps<{ result: { number: string; items: number; total: string }; html: string }>) {
    const { number, items, total } = data.result;
    return (
        <ChatFrame className="grid gap-2 bg-slate-50 p-3 dark:bg-zinc-950">
            <p className="text-xs text-slate-600 dark:text-slate-300">
                No. {number} · {items} {items === 1 ? 'line' : 'lines'} · {total}
            </p>
            <DocumentPreview
                title={`Document ${number} preview`}
                html={data.html}
                className="h-80"
            />
        </ChatFrame>
    );
}

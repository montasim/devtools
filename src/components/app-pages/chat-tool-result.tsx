import { Copy01Icon, Download04Icon, LinkSquare02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { ChatLayout, ChatShimmer, ChatText } from '@/components/ui/chat';
import { useToolRun } from '@/hooks/use-tool-run';
import { DOCUMENT_KINDS, documentAction, saveDocument } from '@/lib/document-export';
import { useToolValuesStore } from '@/stores/tool-values';
import type { AnyTool } from '@/tools';

const NO_VALUES: Record<string, string> = {};

export function ChatToolResult({
    tool,
    name,
    text,
    values = NO_VALUES,
}: {
    tool: AnyTool;
    name: string;
    text: string;
    values?: Record<string, string>;
}) {
    const navigate = useNavigate();
    const run = useToolRun(tool, text, values);
    const [copied, setCopied] = useState(false);
    const ready = run.status === 'ready' ? String(tool.emailText(run.result)) : '';
    const document = DOCUMENT_KINDS[tool.id]?.html ? ready : '';
    const shown = document ? '' : ready;
    const open = () => {
        const store = useToolValuesStore.getState();
        store.set(tool.id, 'text', text);
        for (const [key, value] of Object.entries(values)) store.set(tool.id, key, value);
        void navigate({ to: '/tools/$toolId', params: { toolId: tool.id } });
    };
    return (
        <>
            {run.status === 'work' ? (
                <ChatShimmer>Running {name}…</ChatShimmer>
            ) : (
                <ChatText kind="muted">
                    {run.status === 'error'
                        ? `${name} couldn’t run: ${run.error?.title ?? 'something went wrong'}. ${run.error?.detail ?? ''}`
                        : `Ran ${name} on your text, on this device.`}
                </ChatText>
            )}
            {shown ? <ChatText kind="result">{shown}</ChatText> : null}
            <ChatLayout kind="actions">
                {shown ? (
                    <Button
                        size="sm"
                        onClick={() =>
                            void navigator.clipboard
                                ?.writeText(shown)
                                .then(() => setCopied(true))
                                .catch(() => setCopied(false))
                        }
                    >
                        <HugeiconsIcon icon={Copy01Icon} />
                        {copied ? 'Copied' : 'Copy'}
                    </Button>
                ) : null}
                {document
                    ? tool.downloads.map((label) => (
                          <Button
                              key={label}
                              size="sm"
                              onClick={() =>
                                  saveDocument(label, {
                                      title: name,
                                      typed: text,
                                      output: document,
                                      kind: DOCUMENT_KINDS[tool.id],
                                  })
                              }
                          >
                              <HugeiconsIcon icon={Download04Icon} />
                              {documentAction(label)}
                          </Button>
                      ))
                    : null}
                <Button size="sm" onClick={open}>
                    <HugeiconsIcon icon={LinkSquare02Icon} />
                    Open in {name}
                </Button>
            </ChatLayout>
        </>
    );
}

import {
    ArrowDown01Icon,
    ArrowRight02Icon,
    ArrowUp01Icon,
    CheckmarkCircle02Icon,
    Copy01Icon,
    Download04Icon,
    LinkSquare02Icon,
    Tick02Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useNavigate } from '@tanstack/react-router';
import { useMemo, useRef, useState } from 'react';

import { SEC_TOOL_PAGES } from '@/components/page-types/sec-tool-setups';
import { Button } from '@/components/ui/button';
import { ChatLayout, ChatSetting, ChatShimmer, ChatText } from '@/components/ui/chat';
import { ChatTook } from '@/components/ui/chat-took';
import { MenuButton } from '@/components/ui/workspace';
import { useToolRun } from '@/hooks/use-tool-run';
import { DOCUMENT_KINDS, documentAction, saveDocument } from '@/lib/document-export';
import { downloadText } from '@/lib/download';
import { missingFormats } from '@/lib/download-formats';
import { withPaths } from '@/lib/file-paths';
import { filesDownloads } from '@/lib/files-downloads';
import { fillTool } from '@/lib/fill-tool';
import { downloadTextAs, fileNameFor } from '@/lib/shown-result';
import type { AnyTool } from '@/tools';
import { optionsOf } from '@/tools/define';

const NO_VALUES: Record<string, string | number | boolean> = {};

const shownValue = (value: unknown) =>
    Array.isArray(value) ? value.join(', ') : typeof value === 'object' ? '…' : String(value);

export function ChatToolResult({
    tool,
    name,
    text,
    files,
    values = NO_VALUES,
    compact,
    onOpen,
}: {
    tool: AnyTool;
    name: string;
    text: string;
    files?: File[];
    values?: Record<string, string | number | boolean>;
    compact?: boolean;
    onOpen?: (toolId: string) => void;
}) {
    const navigate = useNavigate();
    const used = Object.entries(optionsOf(tool.options, values));
    const items = useMemo(() => (files ? withPaths(files) : undefined), [files]);
    const run = useToolRun(tool, items ?? text, values);
    const [began] = useState(() => performance.now());
    const [copied, setCopied] = useState(false);
    const [settingsOpen, setSettingsOpen] = useState(true);
    const resultBox = useRef<HTMLSpanElement>(null);
    const ready = run.status === 'ready' ? String(tool.emailText(run.result)) : '';
    const document = DOCUMENT_KINDS[tool.id]?.html ? ready : '';
    const shown = document ? '' : ready;
    const open = () => {
        fillTool(tool.id, text, values);
        if (onOpen) onOpen(tool.id);
        else void navigate({ to: '/tools/$toolId', params: { toolId: tool.id } });
    };
    const settings = used.length ? (
        <>
            <Button
                variant="ghost"
                size="sm"
                aria-expanded={settingsOpen}
                onClick={() => setSettingsOpen(!settingsOpen)}
            >
                Settings · {used.length}
                <HugeiconsIcon icon={settingsOpen ? ArrowUp01Icon : ArrowDown01Icon} />
            </Button>
            {settingsOpen ? (
                <ChatLayout kind="actions">
                    {used.map(([key, value]) => (
                        <ChatSetting key={key} words={key} arrow={ArrowRight02Icon}>
                            <ChatText kind="strong">{shownValue(value)}</ChatText>
                        </ChatSetting>
                    ))}
                </ChatLayout>
            ) : null}
        </>
    ) : null;
    const asText = (label: string) => () =>
        void downloadTextAs(name, label, shown, resultBox.current);
    const ownDownloads = (tool.downloads.length ? tool.downloads : ['Text']).map((label) => ({
        label,
        onSelect: () => {
            const file =
                run.status === 'ready'
                    ? SEC_TOOL_PAGES[tool.id]?.files?.[label]?.(run.result)
                    : undefined;
            if (file) return downloadText(file.name, file.text, file.type);
            if (label === 'JSON' && run.status === 'ready')
                return downloadText(
                    fileNameFor(name, 'json'),
                    `${JSON.stringify(run.result, null, 2)}\n`,
                    'application/json',
                );
            return asText(label)();
        },
    }));
    const fileDownloads =
        items && run.status === 'ready'
            ? filesDownloads(tool.id, run.result, items, (result) => tool.emailText(result)).map(
                  (item) => ({ label: item.label, onSelect: () => void item.run() }),
              )
            : undefined;
    const downloads = fileDownloads ?? [
        ...ownDownloads,
        ...missingFormats(ownDownloads.map((item) => item.label)).map((label) => ({
            label,
            onSelect: asText(label),
        })),
    ];
    if (run.status === 'work' || run.status === 'empty')
        return <ChatShimmer>Running {name} on this device…</ChatShimmer>;
    if (run.status === 'error')
        return (
            <>
                <ChatText kind="muted">
                    {`${name} couldn’t run: ${run.error?.title ?? 'something went wrong'}. ${run.error?.detail ?? ''}`}
                </ChatText>
                <ChatLayout kind="actions">
                    <Button size="sm" variant="primary" onClick={open}>
                        <HugeiconsIcon icon={LinkSquare02Icon} />
                        Open in {name}
                    </Button>
                </ChatLayout>
            </>
        );
    return (
        <>
            <ChatLayout>
                <ChatText kind="brand">
                    <HugeiconsIcon icon={CheckmarkCircle02Icon} />
                </ChatText>
                <ChatText kind="strong">
                    {items
                        ? compact
                            ? `${name} · ran on ${items.length === 1 ? 'your file' : 'your files'}`
                            : `Done: ${name} on ${items.length === 1 ? (items[0]?.path ?? 'your file') : `${items.length} files`}`
                        : tool.input === 'none'
                          ? compact
                              ? `${name} · ran`
                              : `Done: ${name}`
                          : compact
                            ? `${name} · ran on your text`
                            : `Done: ${name} on your text`}
                </ChatText>
                <ChatText kind="spacer" />
                <ChatTook since={began} />
            </ChatLayout>
            {settings}
            {compact ? null : (
                <>
                    {shown ? (
                        <ChatText kind="result" ref={resultBox}>
                            {shown}
                        </ChatText>
                    ) : null}
                    <ChatLayout kind="actions">
                        <Button size="sm" onClick={open}>
                            <HugeiconsIcon icon={LinkSquare02Icon} />
                            Open in {name}
                        </Button>
                        {shown ? (
                            <Button
                                size="sm"
                                aria-label={copied ? 'Copied' : 'Copy'}
                                onClick={() =>
                                    void navigator.clipboard
                                        ?.writeText(shown)
                                        .then(() => setCopied(true))
                                        .catch(() => setCopied(false))
                                }
                            >
                                <HugeiconsIcon icon={copied ? Tick02Icon : Copy01Icon} />
                            </Button>
                        ) : null}
                        {document
                            ? tool.downloads.map((label) => (
                                  <Button
                                      key={label}
                                      size="sm"
                                      variant="primary"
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
                        {shown ? (
                            <MenuButton
                                label="Download"
                                menuLabel="Download options"
                                icon={Download04Icon}
                                items={downloads}
                            />
                        ) : null}
                    </ChatLayout>
                </>
            )}
        </>
    );
}

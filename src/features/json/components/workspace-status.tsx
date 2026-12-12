import {
    AlertCircleIcon,
    CheckmarkCircle02Icon,
    InformationCircleIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { StatusSpacer } from '@/components/workspace/mode';
import { cn } from '@/lib/utils';

import type { WorkspaceModel } from '../hooks/use-workspace';
import { formatBytes } from '../engine/inspect';
import { inputStatus } from './input-pane';
import { markdownOutline } from './markdown-tools';

const byteSize = (text: string) => new TextEncoder().encode(text).length;

const ICON = { idle: InformationCircleIcon, ok: CheckmarkCircle02Icon, err: AlertCircleIcon };
const TONE = { idle: '', ok: 'text-brand', err: 'text-danger' };

const lineCount = (text: string) => (text ? text.split('\n').length : 0);
const wordCount = (text: string) => text.split(/\s+/).filter(Boolean).length;
const plural = (n: number, one: string) => `${n.toLocaleString()} ${one}${n === 1 ? '' : 's'}`;

/** What the workspace's status bar says, as text, so it is easy to check. */
export function workspaceStatus(ws: WorkspaceModel) {
    const outcome = ws.outcome;
    const view = outcome.status === 'ok' ? outcome.result.view : undefined;
    const parts: string[] = [];
    if (view?.kind === 'compare') {
        const count = (kind: string) => view.changes.filter((c) => c.kind === kind).length;
        const removed = count('removed');
        const added = count('added');
        if (removed) parts.push(`${removed.toLocaleString()} removed`);
        if (added) parts.push(`${added.toLocaleString()} added`);
        const changed = count('changed');
        if (changed) parts.push(`${changed.toLocaleString()} changed`);
        parts.push(view.changes.length ? plural(view.changes.length, 'change') : 'No changes');
    } else if (ws.text) {
        const copy = outcome.status === 'ok' ? (outcome.result.copy ?? undefined) : undefined;
        const lines = lineCount(ws.text);
        parts.push(
            copy !== undefined && lineCount(copy) !== lines
                ? `${plural(lines, 'line')} → ${lineCount(copy).toLocaleString()}`
                : plural(lines, 'line'),
        );
        parts.push(plural(wordCount(ws.text), 'word'));
        if (ws.def.input === 'markdown')
            parts.push(plural(markdownOutline(ws.text).length, 'heading'));
    }
    const status =
        outcome.status === 'failed'
            ? { tone: 'err' as const, label: outcome.message }
            : inputStatus(ws);
    return { status, parts, size: ws.text ? `UTF-8 · ${formatBytes(byteSize(ws.text))}` : '' };
}

/** The spec's status line for input | result tools: valid or the problem, counts, size. */
export function WorkspaceStatus({ ws }: { ws: WorkspaceModel }) {
    const { status, parts, size } = workspaceStatus(ws);
    return (
        <>
            <span
                aria-live="polite"
                className={cn(
                    'inline-flex min-w-0 items-center gap-1.5 truncate',
                    TONE[status.tone],
                )}
            >
                <HugeiconsIcon icon={ICON[status.tone]} className="size-3.5 shrink-0" />
                <span className="truncate">{status.label}</span>
            </span>
            {parts.map((part) => (
                <span key={part}>{part}</span>
            ))}
            <StatusSpacer />
            {size && <span>{size}</span>}
        </>
    );
}

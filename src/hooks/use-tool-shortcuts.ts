import { useState, type RefObject } from 'react';

import { useNavigate } from '@tanstack/react-router';

import { useAppShortcut } from '@/hooks/use-app-shortcut';
import { findTool } from '@/lib/catalog';

type Task = { label: string; onSelect?: () => void };

export type ToolShortcutActions = {
    frame: RefObject<HTMLDivElement | null>;
    title: string;
    tasks?: Task[];
    toolId?: string;
    enabled: boolean;
    onDownload?: () => void;
    onSave?: () => void;
    onGuide: () => void;
    onGoToLine: () => void;
    onImport?: () => void;
    onFile: (files: File[]) => void;
    undo?: { run: () => void; can: boolean };
    redo?: { run: () => void; can: boolean };
    tell: (title: string, detail?: string) => void;
};

export function nextTool(id: string | undefined, step: number) {
    const hit = id ? findTool(id) : undefined;
    if (!hit || hit.section.tools.length < 2) return undefined;
    const tools = hit.section.tools;
    const at = tools.findIndex((tool) => tool.id === id);
    return tools[(at + step + tools.length) % tools.length];
}

export function nextTask(tasks: Task[], title: string, step: number) {
    const usable = tasks.filter((task) => task.onSelect || task.label === title);
    const at = usable.findIndex((task) => task.label === title);
    if (usable.length < 2 || at < 0) return undefined;
    return usable[(at + step + usable.length) % usable.length];
}

function copy(text: string, tell: ToolShortcutActions['tell'], title: string, detail: string) {
    void navigator.clipboard
        ?.writeText(text)
        .then(() => tell(title, detail))
        .catch(() => tell('Couldn’t copy', 'The browser blocked the clipboard'));
}

export function resultText(main: HTMLElement) {
    const rows = [...main.querySelectorAll<HTMLElement>('[data-line]')];
    const plain = (node: HTMLElement) => {
        const copy = node.cloneNode(true) as HTMLElement;
        copy.querySelectorAll('[data-copy=skip]').forEach((skip) => skip.remove());
        return copy.textContent ?? '';
    };
    if (rows.length) return rows.map(plain).join('\n');
    const copy = main.cloneNode(true) as HTMLElement;
    copy.querySelectorAll('[data-copy=skip],button,input,label').forEach((skip) => skip.remove());
    document.body.append(copy);
    copy.style.position = 'fixed';
    copy.style.opacity = '0';
    const text = copy.innerText.trim();
    copy.remove();
    return text;
}

export function pickFile(onFiles: (files: File[]) => void, multiple = false) {
    const input = document.createElement('input');
    input.type = 'file';
    input.multiple = multiple;
    input.addEventListener('change', () => {
        const files = [...(input.files ?? [])];
        if (files.length) onFiles(files);
    });
    input.click();
}

export function useToolShortcuts(actions: ToolShortcutActions) {
    const { enabled, tell, title } = actions;
    const [lineCount, setLineCount] = useState(0);
    const navigate = useNavigate();
    const editor = () => actions.frame.current?.querySelector('textarea') ?? null;
    const lines = () => [
        ...(actions.frame.current?.querySelectorAll<HTMLElement>('[data-line]') ?? []),
    ];
    useAppShortcut(
        'Copy result',
        () => {
            const main = actions.frame.current?.querySelector<HTMLElement>(
                '[data-slot=workspace-main]',
            );
            const text = editor()?.value || (main ? resultText(main) : '');
            if (text) copy(text, tell, 'Result copied', title);
            else tell('Nothing to copy yet', 'Run the tool first');
        },
        { enabled },
    );
    useAppShortcut('Save to Library', () => actions.onSave?.(), {
        enabled: enabled && Boolean(actions.onSave),
    });
    useAppShortcut(
        'Import a file or URL',
        () => (actions.onImport ? actions.onImport() : pickFile(actions.onFile)),
        { enabled },
    );
    useAppShortcut(
        'Next / previous task',
        (index) => {
            const step = index === 0 ? 1 : -1;
            const task = nextTask(actions.tasks ?? [], title, step);
            const tool = task ? undefined : nextTool(actions.toolId, step);
            if (task?.onSelect) task.onSelect();
            else if (tool) void navigate({ to: '/tools/$toolId', params: { toolId: tool.id } });
            else tell('There’s no other task here');
        },
        { enabled },
    );
    useAppShortcut('Open the guide', actions.onGuide, { enabled });
    useAppShortcut('Download', () => actions.onDownload?.(), {
        enabled: enabled && Boolean(actions.onDownload),
    });
    useAppShortcut(
        'Copy a share link',
        () => copy(window.location.href, tell, 'Share link copied', title),
        { enabled },
    );
    useAppShortcut(
        'Undo · Redo',
        (index) => {
            const move = index === 0 ? actions.undo : actions.redo;
            if (move?.can) move.run();
            else tell(index === 0 ? 'Nothing to undo' : 'Nothing to redo');
        },
        { enabled: enabled && Boolean(actions.undo), nativeInFields: true },
    );
    useAppShortcut(
        'Go to line',
        () => {
            const area = editor();
            setLineCount(area ? area.value.split('\n').length : lines().length);
            actions.onGoToLine();
        },
        { enabled },
    );
    const goToLine = (line: number) => {
        const area = editor();
        if (area) {
            const start = area.value
                .split('\n')
                .slice(0, line - 1)
                .join('\n').length;
            const at = line > 1 ? start + 1 : 0;
            area.focus();
            area.setSelectionRange(at, at);
            const height = area.scrollHeight / Math.max(1, area.value.split('\n').length);
            area.scrollTop = Math.max(0, (line - 3) * height);
            return;
        }
        const row = lines()[line - 1];
        row?.scrollIntoView({ block: 'center' });
        if (window.matchMedia('(prefers-reduced-motion: no-preference)').matches)
            row?.animate?.(
                [{ backgroundColor: 'var(--accent)' }, { backgroundColor: 'transparent' }],
                {
                    duration: 1200,
                },
            );
    };
    return { lineCount, goToLine };
}

console.assert(
    nextTask(
        [
            { label: 'A', onSelect: () => {} },
            { label: 'B', onSelect: () => {} },
        ],
        'B',
        1,
    )?.label === 'A',
    'the next task wraps around',
);
console.assert(nextTask([{ label: 'A' }], 'A', 1) === undefined, 'one task has no next');
console.assert(nextTool('__none__', 1) === undefined, 'an unknown tool has no neighbour');

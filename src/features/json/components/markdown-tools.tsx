import {
    CodeIcon,
    Link01Icon,
    LeftToRightListBulletIcon,
    TextBoldIcon,
    TextItalicIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { Button } from '@/components/ui/button';
import { Segmented } from '@/components/ui/segmented';
import { InspectorSection } from '@/components/workspace/mode';
import { useUiStore } from '@/stores/ui-store';

import type { CodeEditorHandle } from './code-editor';

/** Headings of a Markdown text (outside code fences), with their line numbers. */
export function markdownOutline(text: string) {
    const out: { level: number; title: string; line: number }[] = [];
    let fence = false;
    text.split('\n').forEach((raw, i) => {
        if (/^\s*(```|~~~)/.test(raw)) fence = !fence;
        const m = !fence && /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(raw);
        if (m) out.push({ level: m[1].length, title: m[2], line: i + 1 });
    });
    return out;
}

/** Wrap the input's selection (or insert at the cursor), keeping the browser's undo. */
function format(before: string, after = '', line = false) {
    const box = document.getElementById('input') as HTMLTextAreaElement | null;
    if (!box) return;
    box.focus();
    const { selectionStart: start, selectionEnd: end, value } = box;
    const picked = value.slice(start, end);
    const text = line
        ? (picked || 'Item')
              .split('\n')
              .map((l) => before + l)
              .join('\n')
        : before + (picked || 'text') + after;
    // execCommand keeps Ctrl+Z working in the textarea; it fires the change like typing does
    document.execCommand('insertText', false, text);
}

const ACTIONS = [
    { label: 'Bold', icon: TextBoldIcon, run: () => format('**', '**') },
    { label: 'Italic', icon: TextItalicIcon, run: () => format('_', '_') },
    { label: 'Link', icon: Link01Icon, run: () => format('[', '](https://)') },
    { label: 'List', icon: LeftToRightListBulletIcon, run: () => format('- ', '', true) },
    { label: 'Code', icon: CodeIcon, run: () => format('`', '`') },
];

/** The writing strip: formatting buttons, and Preview · HTML for To HTML. */
export function MarkdownControls({ html }: { html: boolean }) {
    const view = useUiStore((s) => s.mdView);
    const setView = useUiStore((s) => s.setMdView);
    return (
        <>
            <span className="flex items-center gap-0.5">
                {ACTIONS.map((a) => (
                    <Button
                        key={a.label}
                        variant="ghost"
                        size="icon-sm"
                        aria-label={a.label}
                        title={a.label}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={a.run}
                    >
                        <HugeiconsIcon icon={a.icon} size={15} />
                    </Button>
                ))}
            </span>
            {html && (
                <Segmented
                    variant="spec"
                    ariaLabel="Result"
                    className="shrink-0"
                    value={view}
                    onChange={setView}
                    items={[
                        { value: 'preview', label: 'Preview' },
                        { value: 'html', label: 'HTML' },
                    ]}
                />
            )}
        </>
    );
}

/** The writing inspector: the document's headings; one click jumps to its line. */
export function MarkdownOutline({
    text,
    editor,
}: {
    text: string;
    editor: React.RefObject<CodeEditorHandle | null>;
}) {
    const outline = markdownOutline(text);
    return (
        <aside
            aria-label="Inspector"
            className="hidden w-[280px] shrink-0 flex-col overflow-y-auto border-l border-line bg-surface @min-[70rem]/workspace:flex"
        >
            <InspectorSection title="Outline">
                {outline.length ? (
                    <ol className="m-0 grid list-none gap-0.5 p-0">
                        {outline.map((h) => (
                            <li key={h.line} style={{ paddingLeft: (h.level - 1) * 12 }}>
                                <button
                                    type="button"
                                    onClick={() => editor.current?.revealLine(h.line)}
                                    className="w-full truncate rounded px-1.5 py-1 text-left hover:bg-surface-2"
                                >
                                    {h.title}
                                </button>
                            </li>
                        ))}
                    </ol>
                ) : (
                    <p className="m-0 text-subtle">
                        Headings (# Title, ## Section) appear here as you write.
                    </p>
                )}
            </InspectorSection>
        </aside>
    );
}

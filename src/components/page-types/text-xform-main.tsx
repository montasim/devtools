import { ClipboardIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useState } from 'react';

import type { TextXformOutput, TextXformTool } from '@/components/page-types/text-xform-tools';
import { Button } from '@/components/ui/button';
import {
    CodeBlock,
    CodeInput,
    CodeSurface,
    CopyButton,
    Pane,
    PaneRow,
    PhoneTabs,
    Placeholder,
} from '@/components/ui/code';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useTextXform } from '@/hooks/use-text-xform';
import type { WorkspaceSize } from '@/hooks/use-workspace-size';

export function TextXformMain({
    size,
    tool,
    fallback,
    pasted,
    onPaste,
    editor,
}: {
    size: WorkspaceSize;
    tool?: TextXformTool;
    fallback: TextXformOutput;
    pasted: boolean;
    onPaste: () => void;
    editor?: { value: string; onChange: (value: string) => void; waiting: string };
}) {
    const shown = useTextXform(tool, fallback);
    const [side, setSide] = useState(editor ? 'input' : 'result');
    const inputView = editor ? (
        <CodeInput
            label="Input"
            value={editor.value}
            placeholder="Paste or type text, one item per line"
            onChange={editor.onChange}
        />
    ) : (
        <CodeBlock lines={shown.input} />
    );
    const resultView =
        editor && !editor.value.trim() ? (
            <Placeholder tone="muted">{editor.waiting}</Placeholder>
        ) : (
            <CodeBlock lines={shown.result} />
        );
    const paste = () => {
        onPaste();
        if (editor)
            void navigator.clipboard
                .readText()
                .then(editor.onChange)
                .catch(() => undefined);
    };
    if (size === 'phone')
        return (
            <Pane>
                <PhoneTabs>
                    <ToggleGroup
                        type="single"
                        width="full"
                        value={side}
                        onValueChange={(next) => next && setSide(next)}
                        aria-label="Show"
                    >
                        <ToggleGroupItem value="input">Input</ToggleGroupItem>
                        <ToggleGroupItem value="result">Result</ToggleGroupItem>
                    </ToggleGroup>
                </PhoneTabs>
                <CodeSurface>{side === 'input' ? inputView : resultView}</CodeSurface>
            </Pane>
        );
    return (
        <PaneRow>
            <Pane
                title="Input"
                actions={
                    <Button variant="ghost" size="sm" aria-pressed={pasted} onClick={paste}>
                        <HugeiconsIcon icon={ClipboardIcon} />
                        Paste
                    </Button>
                }
            >
                <CodeSurface>{inputView}</CodeSurface>
            </Pane>
            <Pane title={shown.resultTitle} actions={<CopyButton />}>
                <CodeSurface>{resultView}</CodeSurface>
            </Pane>
        </PaneRow>
    );
}

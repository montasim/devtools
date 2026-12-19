import { useState } from 'react';

import type { TextXformOutput, TextXformTool } from '@/components/page-types/text-xform-tools';
import { CodeBlock, CodeSurface, CopyButton, Pane, PaneRow, PhoneTabs } from '@/components/ui/code';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { ResultEmpty } from '@/components/ui/result-empty';
import { TextSource } from '@/components/ui/text-source';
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
    const resultView =
        editor && !editor.value.trim() ? (
            <ResultEmpty title={editor.waiting} hint="Type or paste text in the input to start" />
        ) : (
            <CodeBlock lines={shown.result} />
        );
    const source = (bare: boolean) =>
        editor ? (
            <TextSource
                bare={bare}
                value={editor.value}
                onChange={editor.onChange}
                pasted={pasted}
                onPaste={onPaste}
            />
        ) : bare ? (
            <CodeSurface>
                <CodeBlock lines={shown.input} />
            </CodeSurface>
        ) : (
            <Pane title="Input">
                <CodeSurface>
                    <CodeBlock lines={shown.input} />
                </CodeSurface>
            </Pane>
        );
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
                {side === 'input' ? source(true) : <CodeSurface>{resultView}</CodeSurface>}
            </Pane>
        );
    return (
        <PaneRow>
            {source(false)}
            <Pane
                title={shown.resultTitle}
                actions={<CopyButton />}
                width={tool?.narrow ? 'narrow' : undefined}
            >
                <CodeSurface>{resultView}</CodeSurface>
            </Pane>
        </PaneRow>
    );
}

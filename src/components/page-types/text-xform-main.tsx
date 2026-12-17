import { ClipboardIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useState } from 'react';

import type { TextXformOutput, TextXformTool } from '@/components/page-types/text-xform-tools';
import { Button } from '@/components/ui/button';
import { CodeBlock, CodeSurface, CopyButton, Pane, PaneRow, PhoneTabs } from '@/components/ui/code';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useTextXform } from '@/hooks/use-text-xform';
import type { WorkspaceSize } from '@/hooks/use-workspace-size';

export function TextXformMain({
    size,
    tool,
    fallback,
    pasted,
    onPaste,
}: {
    size: WorkspaceSize;
    tool?: TextXformTool;
    fallback: TextXformOutput;
    pasted: boolean;
    onPaste: () => void;
}) {
    const shown = useTextXform(tool, fallback);
    const [side, setSide] = useState('result');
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
                <CodeSurface>
                    <CodeBlock lines={side === 'input' ? shown.input : shown.result} />
                </CodeSurface>
            </Pane>
        );
    return (
        <PaneRow>
            <Pane
                title="Input"
                actions={
                    <Button variant="ghost" size="sm" aria-pressed={pasted} onClick={onPaste}>
                        <HugeiconsIcon icon={ClipboardIcon} />
                        Paste
                    </Button>
                }
            >
                <CodeSurface>
                    <CodeBlock lines={shown.input} />
                </CodeSurface>
            </Pane>
            <Pane title={shown.resultTitle} actions={<CopyButton />}>
                <CodeSurface>
                    <CodeBlock lines={shown.result} />
                </CodeSurface>
            </Pane>
        </PaneRow>
    );
}

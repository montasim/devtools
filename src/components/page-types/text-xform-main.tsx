import { useState } from 'react';

import type { TextXformOutput, TextXformTool } from '@/components/page-types/text-xform-tools';
import {
    CodeBlock,
    CodeSurface,
    CopyButton,
    FoundStyles,
    Pane,
    PaneRow,
    PaneStack,
    PhoneTabs,
    StyleGrid,
    StyleTile,
} from '@/components/ui/code';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { ResultEmpty } from '@/components/ui/result-empty';
import { TextSource } from '@/components/ui/text-source';
import { useTextXform } from '@/hooks/use-text-xform';
import type { WorkspaceSize } from '@/hooks/use-workspace-size';
import { foundStyles } from '@/lib/text-tools';

export function TextXformMain({
    size,
    tool,
    fallback,
    pasted,
    onPaste,
    editor,
    group = 'all',
}: {
    size: WorkspaceSize;
    tool?: TextXformTool;
    fallback: TextXformOutput;
    pasted: boolean;
    onPaste: () => void;
    editor?: { value: string; onChange: (value: string) => void; waiting: string };
    group?: string;
}) {
    const shown = useTextXform(tool, fallback);
    const [side, setSide] = useState(editor ? 'input' : 'result');
    const typed = editor?.value.trim() ? editor.value : '';
    const cards = typed && tool?.cards ? tool.cards(typed, group) : [];
    const found = tool?.found ? <FoundStyles found={foundStyles(typed)} /> : null;
    const empty = editor && !typed;
    const resultView = empty ? (
        <CodeSurface>
            <ResultEmpty title={editor.waiting} hint="Type or paste text in the input to start" />
        </CodeSurface>
    ) : tool?.cards ? (
        <StyleGrid art={tool.art}>
            {cards.map((card, index) => (
                <StyleTile key={`${index}-${card.name}`} index={index} art={tool.art} {...card} />
            ))}
        </StyleGrid>
    ) : (
        <CodeSurface>
            <CodeBlock lines={shown.result} wrap={tool?.narrow} />
        </CodeSurface>
    );
    const copy = tool?.cards ? (
        <CopyButton label="Copy all" text={cards.map((card) => card.text).join('\n\n')} />
    ) : (
        <CopyButton />
    );
    const source = (bare: boolean) =>
        editor ? (
            <TextSource
                bare={bare}
                compact={Boolean(tool?.cards)}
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
                {side === 'input' ? source(true) : found}
                {side === 'input' ? null : resultView}
            </Pane>
        );
    if (tool?.cards || tool?.found)
        return (
            <PaneStack split={tool.cards ? 'short' : 'found'}>
                {source(false)}
                {found}
                <Pane title={shown.resultTitle} actions={copy}>
                    {resultView}
                </Pane>
            </PaneStack>
        );
    return (
        <PaneRow>
            {source(false)}
            <Pane
                title={shown.resultTitle}
                actions={copy}
                width={tool?.narrow ? 'narrow' : undefined}
            >
                {resultView}
            </Pane>
        </PaneRow>
    );
}

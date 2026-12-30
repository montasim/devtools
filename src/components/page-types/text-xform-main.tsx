import { useMemo, useState, type ReactNode } from 'react';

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
import { CodeLinesSkeleton, ResultFade } from '@/components/ui/code-lines-skeleton';
import { SkeletonRegion } from '@/components/ui/skeleton';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { ResultEmpty } from '@/components/ui/result-empty';
import { TextSource } from '@/components/ui/text-source';
import { useTextXform } from '@/hooks/use-text-xform';
import type { WorkspaceSize } from '@/hooks/use-workspace-size';
import { clipForPreview, foundStyles } from '@/lib/text-tools';
import { reportLines } from '@/lib/bangla-reports';
import { Button } from '@/components/ui/button';
import type { ToolAction } from '@/tools/define';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { t } from '@/lib/language';

export function TextXformMain({
    size,
    tool,
    resultTitle,
    fallback,
    pasted,
    onPaste,
    editor,
    group = 'all',
    skeleton,
    problem,
    view,
}: {
    size: WorkspaceSize;
    tool?: TextXformTool;
    resultTitle?: ReactNode;
    fallback: TextXformOutput;
    pasted: boolean;
    onPaste: () => void;
    editor?: {
        value: string;
        onChange: (value: string) => void;
        waiting: string;
        limit?: string;
        onFile?: (file: File) => void | Promise<void>;
        onFiles?: (files: File[]) => void | Promise<void>;
        file?: { name: string; size: number; onClose: () => void };
        what?: string;
        label?: string;
        tabs?: ReactNode;
        grid?: ReactNode;
        jumpTo?: { line: number; at: number };
        filled?: boolean;
    };
    group?: string;
    skeleton?: number;
    problem?: { title: string; detail: string; action?: ToolAction };
    view?: { shown: ReactNode; copy: string };
}) {
    const shown = useTextXform(tool, fallback);
    const id = useToolIdentity()?.id;
    const report = useMemo(() => reportLines(id, shown.result), [id, shown.result]);
    const [side, setSide] = useState(editor ? 'input' : 'result');
    const [jumped, setJumped] = useState(editor?.jumpTo);
    if (editor?.jumpTo !== jumped) {
        setJumped(editor?.jumpTo);
        setSide('input');
    }
    const typed = editor?.value.trim() ? editor.value : '';
    const makeCards = tool?.cards;
    const preview = useMemo(() => clipForPreview(typed), [typed]);
    const cards = useMemo(
        () => (preview.text && makeCards ? makeCards(preview.text, group) : []),
        [preview.text, makeCards, group],
    );
    const fullCards = () => (preview.rest && makeCards ? makeCards(typed, group) : cards);
    const found = tool?.found ? <FoundStyles found={foundStyles(typed)} /> : null;
    const empty = editor && !editor.file && !(editor.filled ?? typed);
    const blank = !shown.result.some((line) => line.trim());
    const nothing = Boolean(empty || (problem && blank));
    const resultView = empty ? (
        <CodeSurface>
            <ResultEmpty title={editor.waiting} hint="Type or paste text in the input to start" />
        </CodeSurface>
    ) : problem && blank ? (
        <CodeSurface>
            <ResultEmpty
                title={problem.title}
                hint={problem.detail}
                action={
                    problem.action ? (
                        <Button size="sm" onClick={problem.action.run}>
                            {t(problem.action.label)}
                        </Button>
                    ) : undefined
                }
            />
        </CodeSurface>
    ) : tool?.cards ? (
        <StyleGrid art={tool.art}>
            {cards.map((card, index) => (
                <StyleTile
                    key={`${index}-${card.name}`}
                    index={index}
                    art={tool.art}
                    {...card}
                    copy={preview.rest ? () => fullCards()[index]?.text ?? card.text : undefined}
                    rest={preview.rest || undefined}
                />
            ))}
        </StyleGrid>
    ) : view ? (
        view.shown
    ) : skeleton ? (
        <CodeSurface>
            <SkeletonRegion label={tool?.loads ?? 'Working'}>
                <CodeLinesSkeleton count={skeleton} />
            </SkeletonRegion>
        </CodeSurface>
    ) : (
        <CodeSurface>
            {tool?.loads ? (
                <ResultFade key={shown.result.length ? 'result' : 'none'}>
                    <CodeBlock
                        lines={report}
                        worded={id !== 'query-plan-viewer' && report !== shown.result}
                        wrap={tool.narrow || tool.wraps}
                    />
                </ResultFade>
            ) : (
                <CodeBlock
                    lines={report}
                    worded={report !== shown.result}
                    wrap={tool?.narrow || tool?.wraps}
                />
            )}
        </CodeSurface>
    );
    const copy = tool?.cards ? (
        <CopyButton
            label="Copy all"
            disabled={nothing}
            get={() =>
                fullCards()
                    .map((card) => card.text)
                    .join('\n\n')
            }
        />
    ) : (
        <CopyButton text={view?.copy} disabled={nothing} />
    );
    const source = (bare: boolean) =>
        editor ? (
            <TextSource
                bare={bare}
                compact={Boolean(tool?.cards)}
                value={editor.value}
                onChange={editor.onChange}
                limit={editor.limit}
                onFile={editor.onFile}
                onFiles={editor.onFiles}
                file={editor.file}
                label={editor.label}
                what={editor.what}
                tabs={editor.tabs}
                grid={editor.grid}
                jumpTo={editor.jumpTo}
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
                        aria-label={t('Show')}
                    >
                        <ToggleGroupItem value="input">{t('Input')}</ToggleGroupItem>
                        <ToggleGroupItem value="result">{t('Result')}</ToggleGroupItem>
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
                <Pane title={resultTitle ?? shown.resultTitle} actions={copy}>
                    {resultView}
                </Pane>
            </PaneStack>
        );
    return (
        <PaneRow>
            {source(false)}
            <Pane
                title={resultTitle ?? shown.resultTitle}
                actions={copy}
                width={tool?.narrow ? 'narrow' : undefined}
            >
                {resultView}
            </Pane>
        </PaneRow>
    );
}

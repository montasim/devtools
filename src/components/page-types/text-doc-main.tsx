import { useState, type ReactNode } from 'react';

import { TextDocProse } from '@/components/page-types/text-doc-prose';
import type { TextDocTool } from '@/components/page-types/text-doc-tools';
import { CodeBlock, CodeSurface, Pane, PaneRow, PhoneTabs } from '@/components/ui/code';
import {
    Prose,
    ProseHeading,
    ProseLink,
    ProseList,
    ProseParagraph,
    ProseStrong,
    ProseTitle,
} from '@/components/ui/prose';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useTextDoc } from '@/hooks/use-text-doc';
import type { WorkspaceSize } from '@/hooks/use-workspace-size';

export function TextDocMain({
    own: given,
    size,
    view,
    example,
    added = [],
    resultOnly,
}: {
    own?: TextDocTool;
    size: WorkspaceSize;
    view: string;
    example: ReactNode[];
    added?: string[];
    resultOnly?: boolean;
}) {
    const own = useTextDoc(given);
    const [tab, setTab] = useState('write');
    const showCode = own?.output && !(own.preview && view === 'preview');
    const sourceView = own?.sourcePage ? (
        <TextDocProse lines={own.sourcePage} />
    ) : (
        <CodeSurface pad="md">
            <CodeBlock lines={[...(own?.source ?? example), ...added]} />
        </CodeSurface>
    );
    const result =
        showCode && own?.output ? (
            <CodeSurface pad="md">
                <CodeBlock lines={own.output} />
            </CodeSurface>
        ) : own?.page ? (
            <TextDocProse lines={own.page} />
        ) : (
            <Prose>
                <ProseTitle>Release notes</ProseTitle>
                <ProseHeading>Fixed</ProseHeading>
                <ProseList
                    items={[
                        <>
                            Blur now works on <ProseStrong>iPhone</ProseStrong>
                        </>,
                        'Faster PDF merge',
                    ]}
                />
                <ProseParagraph>
                    See <ProseLink>docs</ProseLink>.
                </ProseParagraph>
            </Prose>
        );
    if (resultOnly && size !== 'phone') return <Pane>{result}</Pane>;
    if (size === 'phone')
        return (
            <Pane>
                <PhoneTabs>
                    <ToggleGroup
                        type="single"
                        width="full"
                        value={tab}
                        onValueChange={(next) => next && setTab(next)}
                        aria-label="Show"
                    >
                        <ToggleGroupItem value="write">
                            {own?.sourcePage ? 'Document' : 'Write'}
                        </ToggleGroupItem>
                        <ToggleGroupItem value="preview">
                            {showCode ? 'Result' : 'Preview'}
                        </ToggleGroupItem>
                    </ToggleGroup>
                </PhoneTabs>
                {tab === 'write' ? sourceView : result}
            </Pane>
        );
    return (
        <PaneRow>
            <Pane>{sourceView}</Pane>
            <Pane>{result}</Pane>
        </PaneRow>
    );
}

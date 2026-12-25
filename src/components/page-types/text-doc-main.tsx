import { useState, type ReactNode } from 'react';

import { TextDocProse } from '@/components/page-types/text-doc-prose';
import type { TextDocTool } from '@/components/page-types/text-doc-tools';
import {
    CodeBlock,
    CodeSurface,
    CopyButton,
    DocumentFrame,
    PdfFrame,
    Pane,
    PaneRow,
    PhoneTabs,
} from '@/components/ui/code';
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
import { ResultEmpty } from '@/components/ui/result-empty';
import { TextSource } from '@/components/ui/text-source';
import { useTextDoc } from '@/hooks/use-text-doc';
import { WordPages } from '@/components/ui/document-preview';
import type { WorkspaceSize } from '@/hooks/use-workspace-size';
import { markdownPage } from '@/lib/markdown';
import type { PageLayout } from '@/lib/page-layout';
import { useThemeStore } from '@/stores/theme';
import { t, tMeaning } from '@/lib/language';

export type TextDocLive = {
    value: string;
    onChange: (value: string) => void;
    placeholder: string;
    what?: string;
    waiting: string;
    resultTitle: string;
    result?: { kind: 'html' | 'code'; text: string } | { kind: 'pdf'; pdf: Blob; text: string };
    jump?: { title: string; occurrence: number; line: number; at: number };
    layout?: PageLayout;
    panes?: 'editor' | 'split' | 'preview';
    remoteImages?: boolean;
    copyHtml?: boolean;
};

const darkTheme = (theme: string) =>
    theme === 'dark' ||
    (theme === 'system' &&
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-color-scheme: dark)').matches);

export function TextDocMain({
    own: given,
    size,
    view,
    example,
    added = [],
    resultOnly,
    live,
    word,
}: {
    word?: { file: File; markdown?: string };
    own?: TextDocTool;
    size: WorkspaceSize;
    view: string;
    example: ReactNode[];
    added?: string[];
    resultOnly?: boolean;
    live?: TextDocLive;
}) {
    const own = useTextDoc(given);
    const [tab, setTab] = useState('write');
    const theme = useThemeStore((state) => state.theme);
    if (live) {
        const input = (bare: boolean) => (
            <TextSource
                bare={bare}
                pad="md"
                what={live.what}
                value={live.value}
                onChange={live.onChange}
                jumpTo={live.jump}
            />
        );
        const output = !live.result ? (
            <ResultEmpty
                title={live.waiting}
                hint={t('{{a}} in the input to start', { a: live.placeholder })}
            />
        ) : live.result.kind === 'pdf' ? (
            <PdfFrame title={live.resultTitle} pdf={live.result.pdf} />
        ) : live.result.kind === 'html' ? (
            <DocumentFrame
                title={live.resultTitle}
                jumpTo={live.jump}
                html={markdownPage(live.result.text, {
                    dark: darkTheme(theme),
                    title: live.resultTitle,
                    layout: live.layout,
                    remoteImages: live.remoteImages,
                })}
            />
        ) : (
            <CodeSurface pad="md">
                <CodeBlock lines={live.result.text.split('\n')} />
            </CodeSurface>
        );
        const copy =
            live.result?.kind === 'code' ? (
                <CopyButton text={live.result.text} />
            ) : live.result?.kind === 'html' && live.copyHtml ? (
                <CopyButton label="Copy HTML" text={live.result.text} />
            ) : undefined;
        if (live.panes === 'editor' && size !== 'phone') return input(false);
        if ((resultOnly || live.panes === 'preview') && size !== 'phone')
            return (
                <Pane title={live.resultTitle} actions={copy}>
                    {output}
                </Pane>
            );
        if (size === 'phone')
            return (
                <Pane>
                    <PhoneTabs>
                        <ToggleGroup
                            type="single"
                            width="full"
                            value={tab}
                            onValueChange={(next) => next && setTab(next)}
                            aria-label={t('Show')}
                        >
                            <ToggleGroupItem value="write">{t('Write')}</ToggleGroupItem>
                            <ToggleGroupItem value="preview">{live.resultTitle}</ToggleGroupItem>
                        </ToggleGroup>
                    </PhoneTabs>
                    {tab === 'write' ? input(true) : output}
                </Pane>
            );
        return (
            <PaneRow>
                {input(false)}
                <Pane title={live.resultTitle} actions={copy}>
                    {output}
                </Pane>
            </PaneRow>
        );
    }
    const showCode = own?.output && !(own.preview && view === 'preview');
    const sourceView = word ? (
        <WordPages file={word.file} />
    ) : own?.sourcePage ? (
        <TextDocProse lines={own.sourcePage} />
    ) : (
        <CodeSurface pad="md">
            <CodeBlock lines={[...(own?.source ?? example), ...added]} />
        </CodeSurface>
    );
    const result = word ? (
        word.markdown === undefined ? (
            <ResultEmpty title="Markdown will appear here" hint="It is made from the Word file" />
        ) : (
            <CodeSurface pad="md">
                <CodeBlock lines={word.markdown.split('\n')} />
            </CodeSurface>
        )
    ) : showCode && own?.output ? (
        <CodeSurface pad="md">
            <CodeBlock lines={own.output} />
        </CodeSurface>
    ) : own?.page ? (
        <TextDocProse lines={own.page} />
    ) : (
        <Prose>
            <ProseTitle>{t('Release notes')}</ProseTitle>
            <ProseHeading>{tMeaning('Fixed', 'release')}</ProseHeading>
            <ProseList
                items={[
                    <>
                        {t('Blur now works on')} <ProseStrong>{t('iPhone')}</ProseStrong>
                    </>,
                    'Faster PDF merge',
                ]}
            />
            <ProseParagraph>
                {t('See')} <ProseLink>{t('docs')}</ProseLink>.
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
                        aria-label={t('Show')}
                    >
                        <ToggleGroupItem value="write">
                            {own?.sourcePage ? t('Document') : t('Write')}
                        </ToggleGroupItem>
                        <ToggleGroupItem value="preview">
                            {showCode ? t('Result') : t('Preview')}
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

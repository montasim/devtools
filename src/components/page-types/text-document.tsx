import { useEffect, useState } from 'react';
import {
    FileEditIcon,
    LayoutTwoColumnIcon,
    ListViewIcon,
    Link01Icon,
    LayoutLeftIcon,
    SourceCodeIcon,
    TextBoldIcon,
    TextItalicIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { TextDocMain, type TextDocLive } from '@/components/page-types/text-doc-main';
import { TextDocStatus } from '@/components/page-types/text-doc-status';
import { TextDocOutline } from '@/components/page-types/text-doc-outline';
import { TEXT_DOC_TOOLS } from '@/components/page-types/text-doc-tools';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { Button } from '@/components/ui/button';
import { StatusNote, Token } from '@/components/ui/code';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { ControlRow } from '@/components/ui/figures';
import {
    BarDivider,
    BarSpacer,
    WideOnly,
    InspectorField,
    InspectorSection,
} from '@/components/ui/workspace';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { useToolRun, runMessage } from '@/hooks/use-tool-run';
import { FILE_LIMITS, limitForFile } from '@/lib/file-limits';
import { DOCUMENT_KINDS, saveDocument } from '@/lib/document-export';
import { pageLayoutOf } from '@/lib/page-layout';
import { markdownHeadings } from '@/lib/markdown';
import { countsLabel } from '@/lib/text-counts';
import { sourcePrompt } from '@/lib/text-import';
import { extensionFor } from '@/lib/shown-result';
import { missingFormats } from '@/lib/download-formats';
import type { HistorySeed } from '@/lib/tool-history';
import { useToolValuesStore, type ToolValue } from '@/stores/tool-values';
import { toolDefinition } from '@/tools/index';
import { useOpenedFiles } from '@/hooks/use-opened-files';
import { useStillPreview } from '@/hooks/use-still-preview';
import { downloadText } from '@/lib/download';
import { wordMarkdown } from '@/lib/docx-view';
import { bytesText } from '@/lib/recording';
import { t } from '@/lib/language';

const NO_VALUES: Record<string, ToolValue> = {};

const STATES: ToolStates = {
    drop: {
        icon: FileEditIcon,
        title: 'Start writing, or drop a .md file',
        detail: 'The preview updates as you type.',
        action: 'Choose file',
        limit: FILE_LIMITS.text,
    },
    work: {
        title: 'Compiling',
        steps: [
            { label: 'LaTeX pass 1', seconds: 3 },
            { label: 'LaTeX pass 2', seconds: 3 },
            { label: 'Make the PDF', seconds: 1 },
        ],
    },
    error: {
        title: 'LaTeX error',
        detail: 'Line 31: Undefined control sequence \\begn. Did you mean \\begin?',
        action: 'Show the spot',
    },
    warning: {
        title: 'Remote images',
        detail: '2 images link to other sites and won’t show in the PDF.',
    },
};

const SOURCE = [
    <Token key="h1" kind="keyword">
        # Release notes
    </Token>,
    '',
    <Token key="h2" kind="keyword">
        ## Fixed
    </Token>,
    <>
        {t('- Blur now works on')} <Token kind="string">**iPhone**</Token>
    </>,
    '- Faster PDF merge',
    '',
    'See [docs](https://example.com).',
];

const fileExtension = (file = 'notes.md') => file.slice(file.lastIndexOf('.'));

const FORMAT = [
    { icon: TextBoldIcon, label: 'Bold', md: '**bold text**', tex: '\\textbf{bold text}' },
    { icon: TextItalicIcon, label: 'Italic', md: '_italic text_', tex: '\\textit{italic text}' },
    {
        icon: Link01Icon,
        label: 'Link',
        md: '[link text](https://example.com)',
        tex: '\\href{https://example.com}{link text}',
    },
    { icon: ListViewIcon, label: 'List', md: '- list item', tex: '\\item list item' },
    { icon: SourceCodeIcon, label: 'Code', md: '`code`', tex: '\\texttt{code}' },
];

const EXPORTS: Record<string, string> = { html: 'HTML', pdf: 'PDF', docx: 'Word' };

const exportFirst = (first: string) => [
    first,
    ...['HTML', 'Markdown', 'PDF'].filter((label) => label !== first),
];

console.assert(exportFirst('PDF').join() === 'PDF,HTML,Markdown', 'chosen export leads');
console.assert(exportFirst('Word').join() === 'Word,HTML,Markdown,PDF', 'Word is added first');

const HISTORY: HistorySeed[] = [
    { label: 'Open thesis.tex', kind: 'open', minutesAgo: 5800 },
    { label: 'Edit chapter 2', kind: 'edit', minutesAgo: 60 },
    { label: 'Compile', kind: 'run', minutesAgo: 58 },
    { label: 'Fix \\begin on line 31', kind: 'edit', minutesAgo: 12 },
    { label: 'Compile', kind: 'run', minutesAgo: 11 },
];

export function TextDocumentPage({ title = 'Markdown to HTML', tasks, state }: PageTypeProps) {
    const identity = useToolIdentity();
    const own = identity ? TEXT_DOC_TOOLS[identity.id] : undefined;
    const [view, setView] = useState('preview');
    const [added, setAdded] = useState<string[]>([]);
    const [layout, setLayout] = useState('split');
    const [exportAs, setExportAs] = useState('html');
    const latex = identity?.id === 'latex-editor';
    const hidePdfSidebarHeadings = latex || identity?.id === 'markdown-to-pdf';
    const definition = toolDefinition(identity?.id);
    const still = useStillPreview();
    const wordTool = Boolean(own?.file.endsWith('.docx')) && !definition;
    const wordFile = useOpenedFiles(wordTool ? (identity?.id ?? '') : '')[0];
    const [converted, setConverted] = useState<{ file: File; markdown: string }>();
    useEffect(() => {
        if (!wordTool || !wordFile) return;
        let current = true;
        void wordMarkdown(wordFile).then(
            (markdown) => current && setConverted({ file: wordFile, markdown }),
            () => current && setConverted({ file: wordFile, markdown: '' }),
        );
        return () => {
            current = false;
        };
    }, [wordTool, wordFile]);
    const markdown = wordFile && converted?.file === wordFile ? converted.markdown : undefined;
    const word = wordTool && wordFile ? { file: wordFile, markdown } : undefined;
    const markdownName = wordFile?.name.replace(/\.docx$/i, '') + '.md';
    const kind = definition ? DOCUMENT_KINDS[definition.id] : undefined;
    const values = useToolValuesStore((store) =>
        definition ? (store.tools[definition.id] ?? NO_VALUES) : NO_VALUES,
    );
    const remember = useToolValuesStore((store) => store.set);
    const typed = typeof values.text === 'string' ? values.text : '';
    const run = useToolRun(definition, typed, values);
    const output = run.status === 'ready' ? String(run.result) : '';
    const pageLayout = pageLayoutOf(definition?.id, run.options);
    const preview = Boolean(kind?.html);
    const outlined = !kind || (preview && kind.takes === 'Markdown');
    const headings = outlined && kind ? markdownHeadings(typed) : [];
    const [jump, setJump] = useState<TextDocLive['jump']>();
    const pickHeading = (index: number) => {
        const heading = headings[index];
        if (!heading) return;
        setJump({
            title: heading.title,
            occurrence: headings.slice(0, index).filter((other) => other.title === heading.title)
                .length,
            line: heading.line,
            at: (jump?.at ?? 0) + 1,
        });
    };
    const live: TextDocLive | undefined =
        definition && kind
            ? {
                  value: typed,
                  onChange: (text) => remember(definition.id, 'text', text),
                  placeholder: `Paste or type ${kind.takes}`,
                  what: kind.takes === 'Text' ? 'text' : kind.takes,
                  waiting: `${kind.waiting} will appear here`,
                  resultTitle: preview ? 'Preview' : kind.result,
                  result: output ? { kind: preview ? 'html' : 'code', text: output } : undefined,
                  jump,
                  layout: pageLayout,
                  ...(definition.id === 'markdown-editor'
                      ? {
                            panes:
                                values.panes === 'editor' || values.panes === 'preview'
                                    ? values.panes
                                    : 'split',
                            remoteImages: values.remoteImages !== false,
                            copyHtml: true,
                        }
                      : {}),
              }
            : undefined;
    const save = (label: string) => {
        if (!definition || run.status !== 'ready') return;
        saveDocument(label, { title, typed, output, kind, layout: pageLayout });
    };
    const states: ToolStates = latex
        ? STATES
        : {
              ...STATES,
              drop: {
                  icon: FileEditIcon,
                  detail: 'The preview updates as you type.',
                  action: 'Choose file',
                  limit: limitForFile(fileExtension(own?.file)),
                  title: t('Start writing, or drop a {{a}} file', { a: fileExtension(own?.file) }),
              },
              work: {
                  title: 'Converting',
                  steps: [
                      { label: 'Read the text', seconds: 1 },
                      { label: 'Lay out the document', seconds: 3 },
                      { label: 'Write the file', seconds: 1 },
                  ],
              },
              error: {
                  title: t('{{a}} can’t be read', { a: own?.file ?? 'notes.md' }),
                  detail: 'It isn’t readable text. Save it again and open the new copy.',
                  action: 'Choose another file',
              },
              warning: own?.warning ?? {
                  title: 'Remote images',
                  detail: '2 images link to other sites and won’t show in the PDF.',
              },
          };
    const history: HistorySeed[] = latex
        ? HISTORY
        : [
              { label: `Open ${own?.file ?? 'notes.md'}`, kind: 'open', minutesAgo: 30 },
              { label: 'Edit the text', kind: 'edit', minutesAgo: 4 },
          ];
    return (
        <ToolWorkspace
            history={history}
            guide={
                wordTool
                    ? {
                          steps: [
                              'Choose a Word (.docx) file. It opens on this device.',
                              'The left side shows its real pages. Scroll, or use the arrows and the page box under the page.',
                              'The Markdown on the right is made from its headings, paragraphs and lists.',
                              'Download it as Markdown',
                          ],
                          tip: 'Pages are split where the Word file has page or section breaks.',
                      }
                    : undefined
            }
            run={definition ? run : undefined}
            state={
                wordTool
                    ? wordFile
                        ? 'ready'
                        : still
                          ? state
                          : 'empty'
                    : live && (!state || state === 'ready')
                      ? run.status === 'error'
                          ? 'error'
                          : run.status === 'work'
                            ? 'work'
                            : 'ready'
                      : state
            }
            states={live && run.error ? { ...states, error: runMessage(run) } : states}
            title={title}
            tasks={tasks ?? [{ label: title }]}
            file={
                live
                    ? undefined
                    : word
                      ? {
                            name: word.file.name,
                            detail: bytesText(word.file.size),
                            icon: FileEditIcon,
                            onRemove: () => undefined,
                        }
                      : {
                            name: own?.file ?? 'notes.md',
                            detail: '2.1 KB',
                            icon: FileEditIcon,
                            onRemove: () => undefined,
                        }
            }
            canUndo
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                items: (live && definition
                    ? definition.downloads
                    : (own?.downloads ?? exportFirst(EXPORTS[exportAs] ?? 'HTML'))
                )
                    .concat(live && definition ? missingFormats(definition.downloads) : [])
                    .map((label) => ({
                        label,
                        onSelect: word
                            ? () =>
                                  markdown === undefined
                                      ? undefined
                                      : downloadText(markdownName, markdown, 'text/markdown')
                            : live && extensionFor(label) !== 'png'
                              ? () => save(label)
                              : undefined,
                    })),
            }}
            optionsRight={identity?.id === 'markdown-to-pdf' || identity?.id === 'latex-editor'}
            sheetTitle="Settings"
            options={
                <>
                    <ControlRow>
                        {FORMAT.map((item) => (
                            <Button
                                key={item.label}
                                variant="ghost"
                                size="icon-sm"
                                aria-label={t(item.label)}
                                onClick={() =>
                                    setAdded((lines) => [...lines, latex ? item.tex : item.md])
                                }
                            >
                                <HugeiconsIcon icon={item.icon} />
                            </Button>
                        ))}
                    </ControlRow>
                    <WideOnly>
                        <BarDivider />
                        <ToggleGroup
                            type="single"
                            value={view}
                            onValueChange={(next) => next && setView(next)}
                            aria-label={t('Output')}
                        >
                            <ToggleGroupItem value="preview">{t('Preview')}</ToggleGroupItem>
                            <ToggleGroupItem value="html">{t('HTML')}</ToggleGroupItem>
                        </ToggleGroup>
                        <BarSpacer />
                        <ToggleGroup
                            type="single"
                            value={layout}
                            onValueChange={(next) => next && setLayout(next)}
                            aria-label={t('Layout')}
                        >
                            <ToggleGroupItem value="split" aria-label={t('Side by side')}>
                                <HugeiconsIcon icon={LayoutTwoColumnIcon} />
                            </ToggleGroupItem>
                            <ToggleGroupItem value="preview" aria-label={t('Preview only')}>
                                <HugeiconsIcon icon={LayoutLeftIcon} />
                            </ToggleGroupItem>
                        </ToggleGroup>
                    </WideOnly>
                </>
            }
            main={(size) => (
                <TextDocMain
                    own={own}
                    size={size}
                    view={view}
                    example={SOURCE}
                    added={added}
                    resultOnly={layout === 'preview'}
                    live={live}
                    word={word}
                />
            )}
            status={
                <>
                    {live && typed ? <StatusNote>{countsLabel(typed)}</StatusNote> : null}
                    {live ? (
                        <StatusNote>
                            {run.summary.join(' · ') ||
                                sourcePrompt(kind?.takes === 'Text' ? 'text' : kind?.takes)}
                        </StatusNote>
                    ) : word ? (
                        <StatusNote>
                            {markdown === undefined
                                ? markdownName
                                : t('{{a}} headings · {{b}}', {
                                      a: markdownHeadings(markdown).length,
                                      b: markdownName,
                                  })}
                        </StatusNote>
                    ) : (
                        <>
                            <TextDocStatus own={own} />
                            <BarSpacer />
                            <StatusNote>{t('Ln 4, Col 18')}</StatusNote>
                        </>
                    )}
                </>
            }
            inspectorLabel={outlined ? 'Settings' : undefined}
            inspector={
                outlined ? (
                    <>
                        <TextDocOutline
                            own={own}
                            showTitle={!hidePdfSidebarHeadings}
                            headings={
                                live
                                    ? headings.map(({ title }) => title)
                                    : word
                                      ? markdownHeadings(markdown ?? '').map(({ title }) => title)
                                      : undefined
                            }
                            current={
                                live
                                    ? jump
                                        ? headings.findIndex(
                                              (heading) => heading.line === jump.line,
                                          )
                                        : -1
                                    : word
                                      ? -1
                                      : 0
                            }
                            onPick={live ? pickHeading : undefined}
                            empty={word ? 'None in this Word file' : undefined}
                        />
                        {own ? null : (
                            <InspectorSection title={hidePdfSidebarHeadings ? undefined : 'Export'}>
                                <InspectorField label="As">
                                    <Select value={exportAs} onValueChange={setExportAs}>
                                        <SelectTrigger width="full" aria-label={t('Export as')}>
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="html">{t('HTML')}</SelectItem>
                                            <SelectItem value="pdf">{t('PDF')}</SelectItem>
                                            <SelectItem value="docx">{t('Word')}</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </InspectorField>
                            </InspectorSection>
                        )}
                    </>
                ) : undefined
            }
        />
    );
}

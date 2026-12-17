import { useState } from 'react';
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

import { TextDocMain } from '@/components/page-types/text-doc-main';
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
import { BarDivider, BarSpacer, InspectorField, InspectorSection } from '@/components/ui/workspace';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import type { HistorySeed } from '@/lib/tool-history';

const STATES: ToolStates = {
    drop: {
        icon: FileEditIcon,
        title: 'Start writing, or drop a .md file',
        detail: 'The preview updates as you type.',
        action: 'Choose file',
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
        - Blur now works on <Token kind="string">**iPhone**</Token>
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
    const latex = identity?.id === 'latex-compile';
    const states: ToolStates = latex
        ? STATES
        : {
              ...STATES,
              drop: {
                  icon: FileEditIcon,
                  detail: 'The preview updates as you type.',
                  action: 'Choose file',
                  title: `Start writing, or drop a ${fileExtension(own?.file)} file`,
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
                  title: `${own?.file ?? 'notes.md'} can’t be read`,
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
            state={state}
            states={states}
            title={title}
            tasks={tasks ?? [{ label: title }]}
            file={{
                name: own?.file ?? 'notes.md',
                detail: '2.1 KB',
                icon: FileEditIcon,
                onRemove: () => undefined,
            }}
            canUndo
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                items: (own?.downloads ?? exportFirst(EXPORTS[exportAs] ?? 'HTML')).map(
                    (label) => ({ label }),
                ),
            }}
            sheetTitle="Outline and export"
            options={
                <>
                    {FORMAT.map((item) => (
                        <Button
                            key={item.label}
                            variant="ghost"
                            size="icon-sm"
                            aria-label={item.label}
                            onClick={() =>
                                setAdded((lines) => [...lines, latex ? item.tex : item.md])
                            }
                        >
                            <HugeiconsIcon icon={item.icon} />
                        </Button>
                    ))}
                    <BarDivider />
                    <ToggleGroup
                        type="single"
                        value={view}
                        onValueChange={(next) => next && setView(next)}
                        aria-label="Output"
                    >
                        <ToggleGroupItem value="preview">Preview</ToggleGroupItem>
                        <ToggleGroupItem value="html">HTML</ToggleGroupItem>
                    </ToggleGroup>
                    <BarSpacer />
                    <ToggleGroup
                        type="single"
                        value={layout}
                        onValueChange={(next) => next && setLayout(next)}
                        aria-label="Layout"
                    >
                        <ToggleGroupItem value="split" aria-label="Side by side">
                            <HugeiconsIcon icon={LayoutTwoColumnIcon} />
                        </ToggleGroupItem>
                        <ToggleGroupItem value="preview" aria-label="Preview only">
                            <HugeiconsIcon icon={LayoutLeftIcon} />
                        </ToggleGroupItem>
                    </ToggleGroup>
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
                />
            )}
            status={
                <>
                    <TextDocStatus own={own} />
                    <BarSpacer />
                    <StatusNote>Ln 4, Col 18</StatusNote>
                </>
            }
            inspectorLabel="Outline and export"
            inspector={
                <>
                    <TextDocOutline own={own} />
                    {own ? null : (
                        <InspectorSection title="Export">
                            <InspectorField label="As">
                                <Select value={exportAs} onValueChange={setExportAs}>
                                    <SelectTrigger width="full" aria-label="Export as">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="html">HTML</SelectItem>
                                        <SelectItem value="pdf">PDF</SelectItem>
                                        <SelectItem value="docx">Word</SelectItem>
                                    </SelectContent>
                                </Select>
                            </InspectorField>
                        </InspectorSection>
                    )}
                </>
            }
        />
    );
}

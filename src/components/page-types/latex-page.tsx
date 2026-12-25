import { FileEditIcon } from '@hugeicons/core-free-icons';
import { useEffect, useRef } from 'react';

import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { TextDocMain } from '@/components/page-types/text-doc-main';
import { TextDocOutline } from '@/components/page-types/text-doc-outline';
import { LATEX_PROJECTS, TEXT_DOC_TOOLS } from '@/components/page-types/text-doc-tools';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { StatusNote } from '@/components/ui/code';
import { BarSpacer } from '@/components/ui/workspace';
import { useLatex } from '@/hooks/use-latex';
import { useOpenedFiles } from '@/hooks/use-opened-files';
import { FILE_LIMITS } from '@/lib/file-limits';
import { downloadBlob } from '@/lib/download';
import { latexHeadings } from '@/lib/latex';
import { zipFiles } from '@/lib/zip-create';
import { useToolValuesStore, type ToolValue } from '@/stores/tool-values';
import { t } from '@/lib/language';

const ID = 'latex-editor';
const NO_VALUES: Record<string, ToolValue> = {};

export function LatexPage({ title = 'LaTeX editor', tasks, state }: PageTypeProps) {
    const values = useToolValuesStore((store) => store.tools[ID] ?? NO_VALUES);
    const remember = useToolValuesStore((store) => store.set);
    const source = typeof values.text === 'string' ? values.text : '';
    const engineLabel = values.engine === 'XeLaTeX' ? 'XeLaTeX' : 'pdfLaTeX';
    const files = useOpenedFiles(`${ID}:projectFiles`);
    const compiled = useLatex(source, engineLabel === 'XeLaTeX' ? 'xelatex' : 'pdflatex', files);
    const name =
        (typeof values.name === 'string' ? values.name.trim() : '').replace(/[\\/:*?"<>|]/g, '') ||
        'document';
    const project = typeof values.project === 'string' ? values.project : 'Current draft';
    const shown = useRef(project);
    useEffect(() => {
        if (shown.current === project) return;
        shown.current = project;
        const starter = LATEX_PROJECTS[project]?.source;
        if (starter) remember(ID, 'text', starter.join('\n'));
    }, [project, remember]);
    const pdf = compiled.pdf;
    const summary =
        compiled.status === 'busy'
            ? `${compiled.stage ?? 'Compiling'} · ${engineLabel}`
            : compiled.status === 'ready'
              ? `Compiled with ${compiled.engine === 'xelatex' ? 'XeLaTeX' : 'pdfLaTeX'} · ${name}.pdf`
              : compiled.status === 'error'
                ? 'Can’t compile'
                : 'Paste or type LaTeX; it compiles when you stop typing';
    const states: ToolStates = {
        drop: {
            icon: FileEditIcon,
            title: 'Start writing, or drop a .tex file',
            detail: 'The PDF updates when you stop typing.',
            action: 'Choose file',
            limit: FILE_LIMITS.latex,
        },
        work: { title: 'Compiling', steps: [{ label: 'Compile', seconds: 3 }] },
        error: { title: 'LaTeX error', detail: compiled.error ?? 'Check the source.' },
        warning: { title: 'Large document', detail: 'Compiling may take a while.' },
    };
    const save = async (label: string) => {
        if (label === 'PDF' && pdf) return downloadBlob(`${name}.pdf`, pdf);
        if (label === 'ZIP' && source.trim())
            return downloadBlob(
                `${name}.zip`,
                await zipFiles([new File([source], 'main.tex'), ...files]),
            );
    };
    return (
        <ToolWorkspace
            history={[
                { label: 'Edit the source', kind: 'edit', minutesAgo: 4 },
                { label: 'Compile', kind: 'run', minutesAgo: 3 },
            ]}
            state={
                !state || state === 'ready'
                    ? compiled.status === 'error'
                        ? 'error'
                        : 'ready'
                    : state
            }
            states={states}
            title={title}
            tasks={tasks ?? [{ label: title }]}
            canUndo
            idle={!source.trim()}
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                disabled: !source.trim(),
                items: (TEXT_DOC_TOOLS[ID]?.downloads ?? ['PDF', 'ZIP']).map((label) => ({
                    label,
                    onSelect: () => void save(label),
                })),
            }}
            guide={{
                steps: [
                    'Write or paste LaTeX in Input, or pick a starter in Open a saved project',
                    'Pick the Compiler: pdfLaTeX for most documents, XeLaTeX for system fonts and other scripts',
                    'Add images, .bib or other .tex files in Project files',
                    'The PDF appears beside the source when you stop typing; Download saves the PDF or a ZIP of the project',
                ],
                tip: 'compiling runs in your browser. The first compile downloads LaTeX and the packages a document uses; your files stay on this device.',
            }}
            main={(size) => (
                <TextDocMain
                    size={size}
                    view="preview"
                    example={[]}
                    live={{
                        value: source,
                        onChange: (text) => remember(ID, 'text', text),
                        placeholder: 'Paste or type LaTeX',
                        waiting: 'The PDF will appear here',
                        resultTitle: 'PDF',
                        result: pdf ? { kind: 'pdf', pdf, text: '' } : undefined,
                    }}
                />
            )}
            status={
                <>
                    <StatusNote>{summary}</StatusNote>
                    <BarSpacer />
                    <StatusNote>
                        {files.length
                            ? t('{{a}} project file{{b}}', {
                                  a: files.length,
                                  b: files.length === 1 ? '' : 's',
                              })
                            : 'main.tex'}
                    </StatusNote>
                </>
            }
            inspectorLabel="Settings"
            inspector={
                <TextDocOutline
                    headings={latexHeadings(source)}
                    empty={'Add \\section{Title} to list one'}
                />
            }
        />
    );
}

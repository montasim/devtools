import { File01Icon } from '@hugeicons/core-free-icons';
import { useMemo, useState } from 'react';

import { BizBlankFields, blankId } from '@/components/page-types/biz-blank-fields';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { PdfFormDetails } from '@/components/page-types/pdf-form-details';
import { PdfMarkStage } from '@/components/page-types/pdf-mark-stage';
import { PdfPassword } from '@/components/page-types/pdf-password';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { Pane, PhoneTabs, StatusNote } from '@/components/ui/code';
import { PdfPages } from '@/components/ui/document-preview';
import { FormPanel } from '@/components/ui/figures';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { BarSpacer, Canvas, InspectorSettings, ZoomControl } from '@/components/ui/workspace';
import { usePdfBlanks } from '@/hooks/use-pdf-blanks';
import { usePdfFiles } from '@/hooks/use-pdf-files';
import { usePdfMarks } from '@/hooks/use-pdf-marks';
import { useSettled } from '@/hooks/use-settled';
import { pickFile } from '@/hooks/use-tool-shortcuts';
import { runMessage, useToolRun } from '@/hooks/use-tool-run';
import { downloadBlob } from '@/lib/download';
import { pdfMessage } from '@/lib/pdf-view';
import { byteLabel } from '@/lib/text-counts';
import { useShellStore } from '@/stores/shell';
import { idleContext } from '@/tools/define';
import { toolDefinition } from '@/tools/index';
import { BLANK_INK, uniqueLabels } from '@/tools/pdf/blanks';
import { inPdfWorker } from '@/tools/pdf/index';
import type { PdfResult } from '@/tools/pdf/report';
import { t } from '@/lib/language';

const FILLER = 'pdf-editor';
const SETTLE_MS = 300;
const PANEL_OPENS = 60;
const LETTER_SIZE = 0.013;

const saveFirst = (result: PdfResult) => {
    const [made] = result.files;
    if (made) downloadBlob(made.name, made.blob);
};

export function BizOwnPdf({
    id,
    title = 'Invoice generator',
    tasks,
    file: given,
    onFile,
}: PageTypeProps & { id: string; file: File; onFile: (file: File | undefined) => void }) {
    const tool = toolDefinition(FILLER);
    const opened = usePdfFiles(useMemo(() => [given], [given]));
    const [file = given] = opened.files;
    const usable = opened.docs[0]?.doc ? file : undefined;
    const { fields, blanks, ready } = usePdfBlanks(usable);
    const marks = usePdfMarks(file, blanks);
    const [page, setPage] = useState(1);
    const [phoneView, setPhoneView] = useState('edit');
    const isForm = fields.length > 0;
    const values = useMemo(() => ({ ...marks.extra, flatten: true }), [marks.extra]);
    const settled = useSettled(values, SETTLE_MS);
    const input = useMemo(() => (ready ? [file] : undefined), [ready, file]);
    const run = useToolRun(tool, input, settled);
    const result = (run.status === 'ready' ? run.result : run.previous) as PdfResult | undefined;
    const shown = isForm ? (result?.files[0]?.blob ?? file) : file;
    const more = useMemo(() => {
        const labels = marks.marks.map((mark) => mark.label ?? '');
        const label = uniqueLabels([...labels, 'Blank']).at(-1);
        return { color: BLANK_INK, text: '', label, size: LETTER_SIZE };
    }, [marks.marks]);
    const choose = () =>
        new Promise<boolean>((resolve) =>
            pickFile(
                ([picked]) => {
                    if (picked) onFile(picked);
                    resolve(true);
                },
                false,
                '.pdf,application/pdf',
            ),
        );
    const goTo = (index: number) => {
        setPhoneView('edit');
        const shell = useShellStore.getState();
        if (shell.hiddenPanels.includes(id)) shell.togglePanel(id);
        setTimeout(() => document.getElementById(blankId(index))?.focus(), PANEL_OPENS);
    };
    const states: ToolStates = {
        drop: {
            icon: File01Icon,
            title: 'Drop your PDF',
            detail: 'Its blanks become boxes to fill in',
            action: 'Choose PDF',
            limit: 'PDF · up to 200 MB',
            onFiles: ([picked]) => picked && onFile(picked),
            onChoose: choose,
            onUrl: onFile,
        },
        work: {
            title: 'Looking for the blanks',
            steps: [{ label: 'Read the lines and boxes', seconds: 1 }],
        },
        error: {
            ...(opened.broken ? pdfMessage(opened.broken) : runMessage(run)),
            action: 'Choose another',
            onAction: () => void choose(),
        },
        warning: { title: 'Check the PDF', detail: 'Some of its pages can’t be used.' },
    };
    const state = opened.locked
        ? 'ready'
        : opened.broken || run.status === 'error'
          ? 'error'
          : ready
            ? 'ready'
            : 'work';
    const list = (inline: boolean) =>
        isForm ? null : <BizBlankFields marks={marks} inline={inline} />;
    const pages = opened.locked ? (
        <PdfPassword
            key={opened.locked.name}
            name={opened.locked.name}
            problem={opened.problem}
            busy={opened.busy}
            onOpen={(password) => void opened.unlock(password)}
        />
    ) : opened.broken ? (
        <Canvas>{null}</Canvas>
    ) : isForm || !ready ? (
        <PdfPages file={shown} page={page} onPage={setPage} />
    ) : (
        <PdfMarkStage
            file={file}
            page={page}
            marks={marks}
            touch={{ mode: 'mark', kind: 'Text', more }}
            onPage={setPage}
            onOpen={goTo}
        />
    );
    return (
        <ToolWorkspace
            history={[{ label: 'Fill in the PDF', kind: 'edit', minutesAgo: 1 }]}
            run={run}
            state={state}
            states={states}
            title={title}
            tasks={tasks ?? [{ label: title }]}
            file={{
                name: given.name,
                detail: byteLabel(given.size),
                icon: File01Icon,
                onRemove: () => onFile(undefined),
            }}
            canUndo={marks.canUndo}
            onUndo={marks.undo}
            canRedo={marks.canRedo}
            onRedo={marks.redo}
            exactFormats
            fitPercent={75}
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                disabled: !ready,
                items: [
                    {
                        label: 'PDF (.pdf)',
                        onSelect: async () =>
                            saveFirst(
                                (await tool?.run([file], values, idleContext())) as PdfResult,
                            ),
                    },
                    ...(marks.marks.length
                        ? [
                              {
                                  label: 'Empty form to reuse (.pdf)',
                                  onSelect: async () =>
                                      saveFirst(
                                          await inPdfWorker('blank-form')(
                                              [file],
                                              { marks: marks.marks },
                                              idleContext(),
                                          ),
                                      ),
                              },
                          ]
                        : []),
                ],
            }}
            main={(at) =>
                at === 'phone' && !opened.locked && !opened.broken ? (
                    <Pane>
                        <PhoneTabs>
                            <ToggleGroup
                                type="single"
                                width="full"
                                value={phoneView}
                                onValueChange={(view) => view && setPhoneView(view)}
                                aria-label={t('Show')}
                            >
                                <ToggleGroupItem value="edit">{t('Fill in')}</ToggleGroupItem>
                                <ToggleGroupItem value="preview">{t('Page')}</ToggleGroupItem>
                            </ToggleGroup>
                        </PhoneTabs>
                        {phoneView === 'preview' ? (
                            pages
                        ) : (
                            <FormPanel pad="document">
                                {isForm ? (
                                    <PdfFormDetails file={file} marks={marks} />
                                ) : (
                                    list(false)
                                )}
                            </FormPanel>
                        )}
                    </Pane>
                ) : (
                    pages
                )
            }
            settingsFirst
            optionsRight
            inspectorLabel="Settings"
            inspector={(at) =>
                at === 'phone' || !ready ? undefined : isForm ? (
                    <PdfFormDetails file={file} marks={marks} />
                ) : (
                    <InspectorSettings>{list(true)}</InspectorSettings>
                )
            }
            status={
                ready && result ? (
                    <>
                        <ZoomControl />
                        <StatusNote tone={result.tone}>{result.status[0]}</StatusNote>
                        <BarSpacer />
                        <StatusNote>{result.status[1]}</StatusNote>
                    </>
                ) : undefined
            }
        />
    );
}

import { Upload04Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { Fragment, useState } from 'react';

import { BizForm } from '@/components/page-types/biz-form';
import { BizOwnPdf } from '@/components/page-types/biz-own-pdf';
import { BizPreview } from '@/components/page-types/biz-preview';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { Button } from '@/components/ui/button';
import { Pane, PhoneTabs, StatusNote } from '@/components/ui/code';
import { FormPanel } from '@/components/ui/figures';
import { FormField } from '@/components/ui/form-fields';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { BarSpacer, InspectorSettings } from '@/components/ui/workspace';
import { useHydrated } from '@/hooks/use-hydrated';
import { useOpenedFiles } from '@/hooks/use-opened-files';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { pickFile } from '@/hooks/use-tool-shortcuts';
import {
    bizHtml,
    bizPaper,
    bizPdf,
    CURRENCIES,
    fitsPdfFont,
    PAPERS,
    readDraft,
    TEMPLATES,
} from '@/lib/biz-paper';
import { downloadBlob, downloadText, printDocument } from '@/lib/download';
import { dayIn, firstNow, firstZone } from '@/lib/first-paint';
import { ownFields } from '@/lib/tool-settings';
import { useChosenFiles } from '@/stores/chosen-files';
import { useShellStore } from '@/stores/shell';
import { useToolValuesStore } from '@/stores/tool-values';
import { t } from '@/lib/language';

const STATES: ToolStates = {
    work: { title: 'Making the PDF', steps: [{ label: 'Lay out the pages', seconds: 1 }] },
    error: {
        title: 'The document isn’t finished',
        detail: 'Fill in what the status bar lists, then download again.',
    },
    warning: {
        title: 'Script not in the PDF font',
        detail: 'PDF opens the print dialog instead, which uses your system’s fonts. Choose “Save as PDF” there.',
    },
};

const PAPER_TITLES: Record<string, string> = {
    'simple-bill-generator': 'Bill',
    'timesheet-to-invoice': 'Invoice',
};
const MENU_CLOSES = 250;
const OWN_PDF = 'invoice-generator';

const isPdfFile = (file: File) => file.type === 'application/pdf' || /\.pdf$/i.test(file.name);

const today = () => {
    const now = new Date();
    return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
};

export function BizDocumentPage({ title = 'Invoice generator', tasks, state }: PageTypeProps) {
    const identity = useToolIdentity();
    const id = identity?.id ?? 'invoice-generator';
    const hydrated = useHydrated();
    const saved = useToolValuesStore((store) => store.tools[id]?.draft);
    const template = useToolValuesStore((store) => store.tools[id]?.template);
    const size = useToolValuesStore((store) => store.tools[id]?.paper);
    const set = useToolValuesStore((store) => store.set);
    const [phoneView, setPhoneView] = useState('edit');
    const own = useOpenedFiles(id).find(isPdfFile);
    const setOwn = (file?: File) => useChosenFiles.getState().choose(id, file ? [file] : []);
    const fields = ownFields(id);
    const draft = readDraft(
        hydrated ? saved : undefined,
        hydrated ? today() : dayIn(firstNow(), firstZone()),
    );
    const paper = bizPaper(
        id,
        PAPER_TITLES[id] ?? title.replace(/ generator$/i, ''),
        fields,
        draft,
    );
    const look = {
        template: typeof template === 'string' ? template : 'Clean',
        paper: typeof size === 'string' ? size : 'A4',
    };
    const change = (next: typeof draft) => set(id, 'draft', JSON.stringify(next));
    const issue = paper.missing.length
        ? t('Needed: {{a}}', { a: paper.missing.map((one) => t(one.label)).join(', ') })
        : paper.problems[0];
    const finished = (save: () => void | Promise<void>) => () => {
        if (!issue) return save();
        setPhoneView('edit');
        const shell = useShellStore.getState();
        if (shell.hiddenPanels.includes(id)) shell.togglePanel(id);
        const first = paper.missing[0]?.key;
        setTimeout(() => document.getElementById(`biz-${first}`)?.focus(), MENU_CLOSES);
        return Promise.reject(new Error(issue));
    };
    const choices = [
        {
            label: 'Template',
            value: look.template,
            items: TEMPLATES,
            pick: (value: string) => set(id, 'template', value),
        },
        ...(fields.some((field) => field.key === 'currency')
            ? [
                  {
                      label: 'Currency',
                      value: draft.values.currency ?? 'USD',
                      items: CURRENCIES,
                      pick: (value: string) =>
                          change({ ...draft, values: { ...draft.values, currency: value } }),
                  },
              ]
            : []),
        {
            label: 'Paper',
            value: look.paper,
            items: PAPERS,
            pick: (value: string) => set(id, 'paper', value),
        },
    ];
    const form = (inline: boolean) => (
        <>
            <BizForm
                id={id}
                fields={fields}
                draft={draft}
                paper={paper}
                inline={inline}
                onChange={change}
            />
        </>
    );
    if (id === OWN_PDF && own)
        return <BizOwnPdf id={id} title={title} tasks={tasks} file={own} onFile={setOwn} />;
    return (
        <ToolWorkspace
            history={[{ label: 'Fill in the form', kind: 'edit', minutesAgo: 3 }]}
            state={state}
            states={STATES}
            title={title}
            tasks={tasks ?? [{ label: title }]}
            canUndo
            exactFormats
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                items: [
                    {
                        label: 'PDF (.pdf)',
                        onSelect: finished(async () =>
                            fitsPdfFont(paper)
                                ? downloadBlob(`${paper.filename}.pdf`, await bizPdf(paper, look))
                                : printDocument(bizHtml(paper, look)),
                        ),
                    },
                    {
                        label: 'Print',
                        onSelect: finished(() => printDocument(bizHtml(paper, look))),
                    },
                    {
                        label: 'Web page (.html)',
                        onSelect: finished(() =>
                            downloadText(
                                `${paper.filename}.html`,
                                bizHtml(paper, look),
                                'text/html',
                            ),
                        ),
                    },
                ],
            }}
            options={choices.map((choice) => (
                <Fragment key={choice.label}>
                    <FormField label={choice.label} inline>
                        <Select value={choice.value} onValueChange={choice.pick}>
                            <SelectTrigger aria-label={t(choice.label)}>
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {choice.items.map((item) => (
                                    <SelectItem key={item} value={item}>
                                        {item}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </FormField>
                    {id === OWN_PDF && choice.label === 'Template' ? (
                        <FormField label="Or your own form" inline>
                            <Button
                                size="sm"
                                onClick={() =>
                                    pickFile(
                                        ([file]) => setOwn(file),
                                        false,
                                        '.pdf,application/pdf',
                                    )
                                }
                            >
                                <HugeiconsIcon icon={Upload04Icon} />
                                {t('Use my own PDF')}
                            </Button>
                        </FormField>
                    ) : null}
                </Fragment>
            ))}
            main={(at) =>
                at === 'phone' ? (
                    <Pane>
                        <PhoneTabs>
                            <ToggleGroup
                                type="single"
                                width="full"
                                value={phoneView}
                                onValueChange={(view) => view && setPhoneView(view)}
                                aria-label={t('Show')}
                            >
                                <ToggleGroupItem value="edit">
                                    {paper.missing.length
                                        ? t('Edit · {{a}} needed', { a: paper.missing.length })
                                        : t('Edit')}
                                </ToggleGroupItem>
                                <ToggleGroupItem value="preview">{t('Preview')}</ToggleGroupItem>
                            </ToggleGroup>
                        </PhoneTabs>
                        {phoneView === 'preview' ? (
                            <BizPreview paper={paper} template={look.template} small />
                        ) : (
                            <FormPanel pad="document">{form(false)}</FormPanel>
                        )}
                    </Pane>
                ) : (
                    <BizPreview paper={paper} template={look.template} small={at === 'tablet'} />
                )
            }
            settingsFirst
            optionsRight
            inspectorLabel="Settings"
            inspector={(at) =>
                at === 'phone' ? undefined : (
                    <>
                        <Separator />
                        <InspectorSettings>{form(true)}</InspectorSettings>
                    </>
                )
            }
            status={
                <>
                    <StatusNote tone={issue ? 'warning' : undefined}>
                        {issue ??
                            (fitsPdfFont(paper)
                                ? t('Ready: {{a}}.pdf', { a: paper.filename })
                                : t('PDF opens the print dialog: this script needs system fonts'))}
                    </StatusNote>
                    <BarSpacer />
                    <StatusNote>{t('Draft kept in this browser')}</StatusNote>
                </>
            }
        />
    );
}

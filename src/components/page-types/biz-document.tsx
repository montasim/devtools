import { useState } from 'react';

import { BizForm } from '@/components/page-types/biz-form';
import { BizPreview } from '@/components/page-types/biz-preview';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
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
import { useToolIdentity } from '@/hooks/use-tool-identity';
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
import { ownFields } from '@/lib/tool-settings';
import { useShellStore } from '@/stores/shell';
import { useToolValuesStore } from '@/stores/tool-values';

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
    const fields = ownFields(id);
    const draft = readDraft(hydrated ? saved : undefined, hydrated ? today() : '');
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
        ? `Needed: ${paper.missing.map((one) => one.label).join(', ')}`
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
        <BizForm
            id={id}
            fields={fields}
            draft={draft}
            paper={paper}
            inline={inline}
            onChange={change}
        />
    );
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
                <FormField key={choice.label} label={choice.label} inline>
                    <Select value={choice.value} onValueChange={choice.pick}>
                        <SelectTrigger aria-label={choice.label}>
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
                                aria-label="Show"
                            >
                                <ToggleGroupItem value="edit">
                                    {paper.missing.length
                                        ? `Edit · ${paper.missing.length} needed`
                                        : 'Edit'}
                                </ToggleGroupItem>
                                <ToggleGroupItem value="preview">Preview</ToggleGroupItem>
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
                                ? `Ready: ${paper.filename}.pdf`
                                : 'PDF opens the print dialog: this script needs system fonts')}
                    </StatusNote>
                    <BarSpacer />
                    <StatusNote>Draft kept in this browser</StatusNote>
                </>
            }
        />
    );
}

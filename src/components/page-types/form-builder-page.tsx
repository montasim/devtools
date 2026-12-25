import { useDeferredValue, useMemo, useState } from 'react';

import { FormBuildList } from '@/components/page-types/form-build-list';
import { FormDragArea } from '@/components/page-types/form-drag-area';
import { FormFieldSettings } from '@/components/page-types/form-field-settings';
import { FormPalette } from '@/components/page-types/form-palette';
import { FormSettings } from '@/components/page-types/form-settings';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { ToolWorkspace } from '@/components/shell/tool-workspace';
import {
    CodeBlock,
    CodeSurface,
    CopyButton,
    Pane,
    PaneToolbar,
    PhoneTabs,
    StatusNote,
} from '@/components/ui/code';
import { FormHeading } from '@/components/ui/form-fields';
import { SandboxFrame } from '@/components/ui/ide';
import { ResultEmpty } from '@/components/ui/result-empty';
import { Separator } from '@/components/ui/separator';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { BarSpacer, InspectorSettings } from '@/components/ui/workspace';
import { useFormDraft } from '@/hooks/use-form-draft';
import { useHydrated } from '@/hooks/use-hydrated';
import { useToolRun } from '@/hooks/use-tool-run';
import { DEV_BUILD_GUIDES } from '@/lib/dev-guides';
import { downloadText } from '@/lib/download';
import { FORM_FORMATS, formCode, formFile, formHtml, type FormFormat } from '@/lib/form-export';
import { FORM_TOOL, formProblem, type FieldType } from '@/lib/form-fields';
import { useToolValuesStore } from '@/stores/tool-values';
import { toolDefinition } from '@/tools/index';
import { t } from '@/lib/language';

const VIEWS = [
    { value: 'build', label: 'Build' },
    { value: 'preview', label: 'Preview' },
    { value: 'code', label: 'Code' },
];

export function FormBuilderPage({ title = 'Form builder', tasks, state }: PageTypeProps) {
    const draft = useFormDraft();
    const { form, selected } = draft;
    const hydrated = useHydrated();
    const savedFormat = useToolValuesStore((store) => store.tools[FORM_TOOL]?.format);
    const set = useToolValuesStore((store) => store.set);
    const format: FormFormat =
        FORM_FORMATS.find((name) => hydrated && name === savedFormat) ?? 'HTML';
    const [view, setView] = useState('build');
    const [dropAt, setDropAt] = useState<number>();
    const [opened, setOpened] = useState<object>();
    const values = useMemo(() => ({ ...form, format }), [form, format]);
    const run = useToolRun(toolDefinition(FORM_TOOL), null, values);
    const problem = formProblem(form);
    const started = form.fields.length > 0;
    const shown = useDeferredValue(form);
    const page = useMemo(() => formHtml(shown, true), [shown]);
    const code = run.status === 'ready' ? String(run.result) : '';
    const add = (type: FieldType, at?: number) => {
        setView('build');
        draft.add(type, at);
    };
    const open = (id?: string) => {
        draft.select(id);
        setOpened({});
    };
    const tabs = (full: boolean) => (
        <ToggleGroup
            type="single"
            {...(full ? { width: 'full' as const } : {})}
            value={view}
            onValueChange={(next) => next && setView(next)}
            aria-label={t('Show')}
        >
            {VIEWS.map((item) => (
                <ToggleGroupItem key={item.value} value={item.value}>
                    {t(item.label)}
                </ToggleGroupItem>
            ))}
        </ToggleGroup>
    );
    const codeTools =
        view === 'code' ? (
            <>
                <ToggleGroup
                    type="single"
                    value={format}
                    onValueChange={(next) => next && set(FORM_TOOL, 'format', next)}
                    aria-label={t('Code')}
                >
                    {FORM_FORMATS.map((name) => (
                        <ToggleGroupItem key={name} value={name}>
                            {name}
                        </ToggleGroupItem>
                    ))}
                </ToggleGroup>
                {code ? <CopyButton text={code} /> : null}
            </>
        ) : null;
    const content =
        view === 'build' ? (
            <FormBuildList draft={draft} dropAt={dropAt} onOpen={open} />
        ) : problem ? (
            <ResultEmpty title={problem.title} hint={problem.detail} />
        ) : view === 'preview' ? (
            <SandboxFrame page={page} forms />
        ) : (
            <CodeSurface>
                <CodeBlock lines={code.split('\n')} wrap />
            </CodeSurface>
        );
    const settings = (
        <>
            {selected ? (
                <>
                    <InspectorSettings>
                        <FormFieldSettings key={selected.id} field={selected} draft={draft} />
                    </InspectorSettings>
                    <Separator />
                </>
            ) : null}
            <InspectorSettings>
                <FormSettings draft={draft} />
            </InspectorSettings>
        </>
    );
    const download = (name: FormFormat) => () => {
        if (problem) return Promise.reject(new Error(problem.title));
        const file = formFile(form, name);
        downloadText(file.name, `${formCode(form, name).trimEnd()}\n`, file.type);
    };
    return (
        <FormDragArea
            fields={form.fields}
            onLift={() => setView('build')}
            onDropAt={setDropAt}
            onAdd={add}
            onMove={draft.move}
        >
            <ToolWorkspace
                state={state}
                idle={!started}
                title={title}
                tasks={tasks ?? [{ label: title }]}
                canUndo={draft.canUndo}
                canRedo={draft.canRedo}
                onUndo={draft.undo}
                onRedo={draft.redo}
                run={run}
                exactFormats
                guide={DEV_BUILD_GUIDES[FORM_TOOL]}
                opened={opened}
                mainAction={{
                    label: 'Download',
                    menuLabel: 'Download options',
                    items: FORM_FORMATS.map((name) => ({ label: name, onSelect: download(name) })),
                }}
                main={(at) =>
                    at === 'phone' ? (
                        <Pane>
                            <PhoneTabs>{tabs(true)}</PhoneTabs>
                            {view === 'build' ? (
                                <FormPalette strip full={draft.full} onAdd={add} />
                            ) : codeTools ? (
                                <PaneToolbar size="compact">{codeTools}</PaneToolbar>
                            ) : null}
                            {content}
                        </Pane>
                    ) : (
                        <Pane>
                            <PaneToolbar>
                                {tabs(false)}
                                <BarSpacer />
                                {codeTools}
                            </PaneToolbar>
                            {content}
                        </Pane>
                    )
                }
                optionsRight
                inspectorLabel="Settings"
                inspector={(at) =>
                    at === 'phone' ? (
                        settings
                    ) : (
                        <>
                            <InspectorSettings>
                                <FormHeading title="Add a field" detail="drag it in, or press it" />
                                <FormPalette full={draft.full} onAdd={add} />
                            </InspectorSettings>
                            <Separator />
                            {settings}
                        </>
                    )
                }
                status={
                    <>
                        <StatusNote tone={started && problem ? 'warning' : undefined}>
                            {started
                                ? (t(problem?.title) ?? run.summary.join(' · '))
                                : t('Updates as you build')}
                        </StatusNote>
                        <BarSpacer />
                        <StatusNote>{t('Draft kept in this browser')}</StatusNote>
                    </>
                }
            />
        </FormDragArea>
    );
}

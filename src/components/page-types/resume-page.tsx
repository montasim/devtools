import { Add01Icon, File01Icon, FolderLibraryIcon } from '@hugeicons/core-free-icons';
import { useDeferredValue, useEffect, useMemo, useState } from 'react';

import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { ResumeForm, type OpenPart } from '@/components/page-types/resume-form';
import { ResumeGallery } from '@/components/page-types/resume-gallery';
import { ToolWorkspace } from '@/components/shell/tool-workspace';
import { Button } from '@/components/ui/button';
import { CodeSurface, Pane, PaneToolbar, PhoneTabs, StatusNote } from '@/components/ui/code';
import { FindingList } from '@/components/ui/findings';
import { FormPanel } from '@/components/ui/figures';
import { FormField } from '@/components/ui/form-fields';
import { ResultEmpty } from '@/components/ui/result-empty';
import { ResumeSheets } from '@/components/ui/resume-sheet';
import { Separator } from '@/components/ui/separator';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { SettingControl } from '@/components/ui/tool-settings';
import { ValidInput } from '@/components/ui/valid-input';
import { BarSpacer, Canvas, InspectorSettings, MenuButton } from '@/components/ui/workspace';
import { useChatLink } from '@/hooks/use-chat-link';
import { useMyResumes } from '@/hooks/use-my-resumes';
import { useResume } from '@/hooks/use-resume';
import { useToolRun } from '@/hooks/use-tool-run';
import { downloadBlob, downloadText } from '@/lib/download';
import { buildSheet } from '@/lib/resume/build';
import { lookOf } from '@/lib/resume/look';
import { checksOf, isStarted, RESUME_TOOL } from '@/lib/resume/model';
import type { TemplateName } from '@/lib/resume/templates';
import { ownFields } from '@/lib/tool-settings';
import { toolDefinition } from '@/tools/index';
import { t } from '@/lib/language';

const LOOKS = ['color', 'headingFont', 'bodyFont', 'spacing', 'dates', 'paper', 'align'];
const GUIDE = {
    steps: [
        'Pick one of 26 templates, or start with a blank page',
        'Type your contact details, then open each section and fill it in',
        'Add, rename, move or remove sections to fit the job',
        'Look at Checklist, then download the PDF or Word file',
    ],
    tip: 'Save keeps this version. Give each version a name, such as the job you want.',
};

export function ResumePage({ title = 'Resume builder', tasks, state }: PageTypeProps) {
    const draft = useResume();
    const { resume, look, photo, crop, values } = draft;
    const started = isStarted(resume);
    const chat = useChatLink();
    const [picked, setPicked] = useState<string>();
    const [open, setOpen] = useState<OpenPart>({ id: '' });
    const [opened, setOpened] = useState<object>();
    const [pages, setPages] = useState(0);
    const [problem, setProblem] = useState('');
    const [face, setFace] = useState<{ from: string; image: string }>();
    const options = useMemo(
        () => ({
            ...look,
            resume:
                typeof values.resume === 'string'
                    ? values.resume
                    : values.resume
                      ? JSON.stringify(resume)
                      : '',
        }),
        [look, values.resume, resume],
    );
    const run = useToolRun(toolDefinition(RESUME_TOOL), null, options);
    const { zoom, x, y } = crop;
    const wanted = photo && look.showPhoto ? JSON.stringify([photo, zoom, x, y]) : '';
    useEffect(() => {
        if (!wanted) return;
        let isCurrent = true;
        const [source, ...place] = JSON.parse(wanted) as [string, number, number, number];
        void import('@/lib/resume/photo')
            .then(({ roundPhoto }) =>
                roundPhoto(source, { zoom: place[0], x: place[1], y: place[2] }),
            )
            .then((image) => isCurrent && setFace({ from: source, image }))
            .catch(() => isCurrent && setProblem('The photo can’t be shown. Choose it again.'));
        return () => {
            isCurrent = false;
        };
    }, [wanted]);
    const shownFace = wanted && face?.from === photo ? face.image : undefined;
    const shown = useDeferredValue(resume);
    const sheet = useMemo(() => buildSheet(shown, look, shownFace), [shown, look, shownFace]);
    const checks = checksOf(resume);
    const errors = checks.filter((one) => one.level === 'Error');
    const fileName = resume.name.trim() || resume.contact.name?.trim() || 'resume';
    const mine = useMyResumes(fileName, started && run.status === 'ready' ? run : undefined);
    const isChoosing = !started && !values.template;
    const view = picked ?? 'preview';
    const phoneView = picked ?? (started && chat ? 'preview' : 'edit');
    const finished = (save: () => Promise<void> | void) => async () => {
        if (!started) throw new Error('Type your details first');
        if (errors[0]) throw new Error(errors[0].text);
        await save();
    };
    const pick = (template: TemplateName) => {
        draft.put(lookOf(template));
        setPicked(started ? 'preview' : undefined);
    };
    const preview = !started ? (
        <ResultEmpty
            title="Your resume will appear here"
            hint="Type your name or any detail in the settings"
        />
    ) : (
        <Canvas align="sheet">
            <ResumeSheets
                sheet={sheet}
                onPages={(count) => {
                    setPages(count);
                    setProblem('');
                }}
                onProblem={setProblem}
            />
        </Canvas>
    );
    const checklist =
        started && checks.length ? (
            <CodeSurface pad="none">
                <FindingList
                    findings={checks.map((one) => ({
                        level: one.level,
                        text: t(one.text, one.values),
                        fix: one.fix,
                        onOpen: () => {
                            setPicked('edit');
                            setOpen({ id: one.section, asked: {} });
                            setOpened({});
                        },
                    }))}
                />
            </CodeSurface>
        ) : started ? (
            <ResultEmpty
                title="Everything is filled in"
                hint="Read it once more, then download it"
            />
        ) : (
            <ResultEmpty
                title="Your checklist will appear here"
                hint="It lists what is missing once you start typing"
            />
        );
    const menu = (
        <MenuButton
            label="My resumes"
            variant="outline"
            icon={FolderLibraryIcon}
            items={[
                {
                    label: t('New resume'),
                    icon: Add01Icon,
                    onSelect: () => {
                        mine.startNew();
                        setPicked(undefined);
                        setOpen({ id: '' });
                    },
                },
                ...mine.saved.map((item) => ({
                    label: item.title,
                    icon: File01Icon,
                    onSelect: () => {
                        mine.open(item);
                        setPicked('preview');
                    },
                })),
            ]}
        />
    );
    const gallery = (
        <ResumeGallery
            {...(values.template || started ? { selected: look.template } : {})}
            onPick={pick}
            actions={
                isChoosing ? (
                    <>
                        <BarSpacer />
                        <Button onClick={() => pick('Professional')}>
                            {t('Start with a blank page')}
                        </Button>
                        {mine.saved.length ? menu : null}
                    </>
                ) : undefined
            }
        />
    );
    const main = (now: string) =>
        now === 'templates' ? gallery : now === 'checklist' ? checklist : preview;
    const tabs = [
        { value: 'preview', label: t('Preview') },
        { value: 'templates', label: t('Templates') },
        {
            value: 'checklist',
            label: started && checks.length ? `${t('Checklist')} ${checks.length}` : t('Checklist'),
        },
    ].map(({ value, label }) => (
        <ToggleGroupItem key={value} value={value}>
            {label}
        </ToggleGroupItem>
    ));
    const form = (
        <>
            <FormField label="Resume name" inline>
                <ValidInput
                    field={{ key: 'name', l: 'Resume name', k: 'text' }}
                    value={resume.name}
                    placeholder={t('Design jobs')}
                    onSave={(name) => draft.change({ name: String(name).slice(0, 80) })}
                />
            </FormField>
            <ResumeForm draft={draft} open={open} onOpen={setOpen} />
        </>
    );
    const isPhoneView = ['edit', 'preview', 'templates', 'checklist'].includes(phoneView);
    return (
        <ToolWorkspace
            state={state}
            idle={!started}
            title={title}
            tasks={tasks ?? [{ label: title }]}
            {...(started ? { file: { name: fileName } } : {})}
            exactFormats
            run={run}
            opened={opened}
            fields={ownFields(RESUME_TOOL)}
            guide={GUIDE}
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                items: [
                    {
                        label: 'PDF document (.pdf)',
                        onSelect: finished(async () => {
                            const { resumePdf } = await import('@/lib/resume/pdf');
                            const bytes = await resumePdf(buildSheet(resume, look, shownFace));
                            downloadBlob(
                                `${fileName}.pdf`,
                                new Blob([bytes as BlobPart], { type: 'application/pdf' }),
                            );
                        }),
                    },
                    {
                        label: 'Word document (.docx)',
                        onSelect: finished(async () => {
                            const { resumeWord } = await import('@/lib/resume/word');
                            downloadBlob(
                                `${fileName}.docx`,
                                await resumeWord(resume, look, shownFace),
                            );
                        }),
                    },
                    {
                        label: 'Plain text (.txt)',
                        onSelect: finished(() =>
                            downloadText(`${fileName}.txt`, `${String(run.result ?? '')}\n`),
                        ),
                    },
                ],
            }}
            options={
                isChoosing
                    ? undefined
                    : ownFields(RESUME_TOOL)
                          .filter(({ key }) => LOOKS.includes(key))
                          .map((field) => (
                              <SettingControl key={field.key} field={field} place="panel" />
                          ))
            }
            main={(at) =>
                isChoosing ? (
                    gallery
                ) : at === 'phone' ? (
                    <Pane>
                        <PhoneTabs>
                            <ToggleGroup
                                type="single"
                                width="full"
                                value={phoneView}
                                onValueChange={setPicked}
                                aria-label={t('Show')}
                            >
                                <ToggleGroupItem value="edit">{t('Edit')}</ToggleGroupItem>
                                {tabs}
                            </ToggleGroup>
                        </PhoneTabs>
                        <PaneToolbar size="compact">{menu}</PaneToolbar>
                        {isPhoneView && phoneView !== 'edit' ? (
                            main(phoneView)
                        ) : (
                            <FormPanel pad="document">{form}</FormPanel>
                        )}
                    </Pane>
                ) : (
                    <Pane>
                        <PaneToolbar>
                            <ToggleGroup
                                type="single"
                                value={view === 'edit' ? 'checklist' : view}
                                onValueChange={setPicked}
                                aria-label={t('Show')}
                            >
                                {tabs}
                            </ToggleGroup>
                            <BarSpacer />
                            {menu}
                        </PaneToolbar>
                        {main(view === 'edit' ? 'checklist' : view)}
                    </Pane>
                )
            }
            settingsFirst
            optionsRight
            inspectorLabel="Settings"
            inspector={(at) =>
                isChoosing || at === 'phone' ? undefined : (
                    <>
                        <Separator />
                        <InspectorSettings>{form}</InspectorSettings>
                    </>
                )
            }
            status={
                <>
                    <StatusNote
                        tone={problem || (started && errors.length) ? 'warning' : undefined}
                    >
                        {problem
                            ? t(problem)
                            : !started
                              ? t(isChoosing ? 'Pick a template to start' : 'Updates as you type')
                              : errors[0]
                                ? t(errors[0].text)
                                : [
                                      pages
                                          ? t(pages === 1 ? '{{a}} page' : '{{a}} pages', {
                                                a: pages,
                                            })
                                          : '',
                                      look.paper,
                                  ]
                                      .filter(Boolean)
                                      .join(' · ')}
                    </StatusNote>
                    <BarSpacer />
                    <StatusNote>{t('Draft kept in this browser')}</StatusNote>
                </>
            }
        />
    );
}

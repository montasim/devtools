import { useMemo } from 'react';

import { FilesReportMain } from '@/components/page-types/files-report-main';
import type { FilesToolSetup } from '@/components/page-types/files-tool-setups';
import { FilesSavedPage } from '@/components/page-types/files-saved-page';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { StatusNote } from '@/components/ui/code';
import { BarSpacer, InspectorSection, KeyValue } from '@/components/ui/workspace';
import { useTypedSecrets } from '@/hooks/use-typed-secrets';
import { useOpenedFiles } from '@/hooks/use-opened-files';
import { pickFile } from '@/hooks/use-tool-shortcuts';
import { runMessage, useToolRun } from '@/hooks/use-tool-run';
import { isDiffTool } from '@/lib/diff-look';
import { chosenLabel, withPaths } from '@/lib/file-paths';
import { filesDownloads } from '@/lib/files-downloads';
import { sizeText } from '@/lib/files-browse';
import { useChosenFiles } from '@/stores/chosen-files';
import { useToolValuesStore, type ToolValue } from '@/stores/tool-values';
import type { FilesReport } from '@/tools/files/report';
import { useSavedReports } from '@/stores/saved-reports';
import { toolDefinition } from '@/tools/index';

const NO_VALUES: Record<string, ToolValue> = {};

export function FilesToolPage({
    id,
    setup,
    title,
    tasks,
    state,
}: PageTypeProps & { id: string; setup: FilesToolSetup }) {
    const tool = toolDefinition(id);
    const saved = useToolValuesStore((store) => store.tools[id] ?? NO_VALUES);
    const [secrets, setSecrets] = useTypedSecrets(id);
    const opened = useOpenedFiles(id);
    const savedReport = useSavedReports((store) => store.reports[id]);
    const items = useMemo(() => (opened.length ? withPaths(opened) : undefined), [opened]);
    const values = useMemo(() => ({ ...saved, ...secrets }), [saved, secrets]);
    const run = useToolRun(tool, items, values);
    const report = (run.status === 'ready' ? run.result : run.previous) as FilesReport | undefined;
    const name = title ?? id;
    const query = typeof saved.query === 'string' ? saved.query : '';
    const addFiles = (files: File[]) =>
        useChosenFiles
            .getState()
            .choose(id, [...(opened.length === 1 ? opened : []), ...files].slice(-2));
    const chooseMore = () =>
        new Promise<boolean>((resolve) =>
            pickFile((files) => {
                addFiles(files);
                resolve(true);
            }, true),
        );
    const message = runMessage(run);
    const states: ToolStates = {
        drop: {
            ...setup.drop,
            icon: setup.icon,
            multiple: setup.multiple,
            ...(setup.two
                ? {
                      onFiles: addFiles,
                      onChoose: chooseMore,
                      onUrl: (file: File) => addFiles([file]),
                  }
                : {}),
        },
        work: { title: setup.work, steps: [{ label: setup.work, seconds: 2 }] },
        error:
            setup.two && opened.length === 1
                ? {
                      ...message,
                      tone: 'info' as const,
                      action: 'Choose file',
                      onAction: () => void chooseMore(),
                  }
                : message,
        warning: { title: 'Check the files', detail: 'Some of them can’t be used.' },
    };
    const shownState =
        state && state !== 'ready'
            ? state
            : !items
              ? 'empty'
              : run.status === 'error'
                ? 'error'
                : run.status === 'work' && run.previous === undefined
                  ? 'work'
                  : 'ready';
    const downloads =
        run.status === 'ready' && tool && items
            ? filesDownloads(id, run.result, items, (result) => tool.emailText(result))
            : [];
    const bytes = opened.reduce((sum, file) => sum + file.size, 0);
    if (savedReport && !opened.length)
        return <FilesSavedPage id={id} saved={savedReport} title={title} tasks={tasks} />;
    return (
        <ToolWorkspace
            history={[{ label: setup.work, kind: 'run', minutesAgo: 1 }]}
            run={run}
            secrets={setup.secret ? secrets : undefined}
            onSecret={
                setup.secret
                    ? (key, value) => setSecrets((current) => ({ ...current, [key]: value }))
                    : undefined
            }
            state={shownState}
            states={states}
            title={name}
            tasks={tasks ?? [{ label: name }]}
            file={{
                name: report?.name ?? chosenLabel(opened),
                detail: report?.detail ?? sizeText(bytes / 1e6),
                icon: setup.icon,
                onRemove: () => setSecrets({}),
            }}
            canUndo
            exactFormats={setup.secret !== undefined}
            guide={setup.guide}
            hints={setup.filter ? { query: 'name, type or folder' } : undefined}
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                items: downloads.map((item) => ({
                    label: item.label,
                    onSelect: () => Promise.resolve(item.run()),
                })),
            }}
            main={(size) =>
                report ? (
                    <FilesReportMain
                        report={report}
                        diff={isDiffTool(id)}
                        query={query}
                        phone={size === 'phone'}
                    />
                ) : null
            }
            status={
                report ? (
                    <>
                        <StatusNote tone={report.tone ?? 'muted'}>{report.status[0]}</StatusNote>
                        <BarSpacer />
                        <StatusNote>{report.status[1]}</StatusNote>
                    </>
                ) : undefined
            }
            inspectorLabel="Details"
            keepInspector
            settingsFirst
            inspector={
                report?.sections.length ? (
                    <>
                        {report.sections.map((section) => (
                            <InspectorSection key={section.title} title={section.title}>
                                {section.facts.map(([label, value]) => (
                                    <KeyValue key={label} label={label}>
                                        {value}
                                    </KeyValue>
                                ))}
                            </InspectorSection>
                        ))}
                    </>
                ) : undefined
            }
        />
    );
}

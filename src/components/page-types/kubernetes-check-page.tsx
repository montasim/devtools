import { useMemo, useState } from 'react';

import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { ServiceMapView } from '@/components/page-types/service-map-view';
import { TextXformMain } from '@/components/page-types/text-xform-main';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { CodeSurface, StatusNote } from '@/components/ui/code';
import { DataTable } from '@/components/ui/data-table';
import { DiffLines } from '@/components/ui/diff-lines';
import { FindingList } from '@/components/ui/findings';
import { EditorTab, EditorTabs } from '@/components/ui/ide';
import { ResultEmpty } from '@/components/ui/result-empty';
import { BarSpacer, ZoomControl } from '@/components/ui/workspace';
import { useOwnValues } from '@/hooks/use-own-values';
import { runMessage, useToolRun } from '@/hooks/use-tool-run';
import { useTypedSecrets } from '@/hooks/use-typed-secrets';
import { DEV_LIVE_PAGES } from '@/lib/dev-guides';
import { t } from '@/lib/language';
import { isPrivateKey } from '@/lib/private-key';
import { downloadResult } from '@/lib/result-downloads';
import { objectMap } from '@/lib/service-map';
import { readTextFile } from '@/lib/text-import';
import { useToolValuesStore } from '@/stores/tool-values';
import type { KubernetesReport } from '@/tools/dev/kubernetes-checker';
import { toolDefinition } from '@/tools/index';

const ID = 'kubernetes-checker';

const FILES = [
    { key: 'text', name: 'Files', what: 'Kubernetes YAML' },
    { key: 'earlier', name: 'Earlier version', what: 'the earlier version' },
] as const;

type FileKey = (typeof FILES)[number]['key'];

const NO_MAP = {
    title: 'Nothing to draw',
    hint: 'The map shows 1 to 150 objects that start or reach containers',
};
const NO_CHANGES = {
    title: 'The changes will appear here',
    hint: 'Paste the version that runs now in the Earlier version tab',
};
const EMPTY: Record<string, { title: string; hint: string }> = {
    Problems: {
        title: 'No problems found',
        hint: 'Only these files are read. The cluster and the images aren’t opened.',
    },
    Resources: {
        title: 'No CPU or memory to add up',
        hint: 'Paste a Deployment, a Job or another object that starts containers',
    },
    Changes: { title: 'No differences', hint: 'Both versions say the same' },
};
const COLUMNS = [
    'Name',
    'Kind',
    'Copies',
    'CPU request',
    'CPU limit',
    'Memory request',
    'Memory limit',
];

const textOf = (value: unknown) => (typeof value === 'string' ? value : '');

export function KubernetesCheckPage({ title = 'Kubernetes checker', tasks, state }: PageTypeProps) {
    const values = useOwnValues(ID);
    const store = useToolValuesStore((state) => state.set);
    const [secrets, setSecrets] = useTypedSecrets(ID);
    const [open, setOpen] = useState<FileKey>('text');
    const [jump, setJump] = useState<{ line: number; at: number }>();
    const [pasted, setPasted] = useState(false);
    const [fit, setFit] = useState(100);
    const typed = {
        text: textOf(secrets.text) || textOf(values.text),
        earlier: textOf(secrets.earlier) || textOf(values.earlier),
    };
    const given = useMemo(() => ({ ...values, earlier: typed.earlier }), [values, typed.earlier]);
    const definition = toolDefinition(ID);
    const run = useToolRun(definition, typed.text, given);
    const report = (
        run.status === 'ready' ? run.result : typed.text.trim() ? run.previous : undefined
    ) as KubernetesReport | undefined;
    const setup = DEV_LIVE_PAGES[ID];
    const file = FILES.find(({ key }) => key === open) ?? FILES[0];
    const view = textOf(values.view) || 'Problems';
    const write = (key: FileKey, text: string) => {
        setJump(undefined);
        const held = isPrivateKey(text);
        setSecrets((current) => ({ ...current, [key]: held ? text : '' }));
        store(ID, key, held ? '' : text);
    };
    const summary = run.summary.join(' · ') || setup.hint;
    const states: ToolStates = {
        work: { title: setup.work, steps: [{ label: setup.work, seconds: 0.5 }] },
        error: runMessage(run),
        warning: { title: 'Long text', detail: 'Results update after you stop typing.' },
    };
    const goTo = (line: number) => {
        setOpen('text');
        setJump({ line: line - 1, at: (jump?.at ?? 0) + 1 });
    };
    const drawing = view === 'Map' && report ? objectMap(report.map) : '';
    const rows = report?.resources.map((row) => Object.values(row)) ?? [];
    const copied: Record<string, string> = {
        Map: drawing,
        Resources: [COLUMNS, ...rows].map((row) => row.join('\t')).join('\n'),
        Changes: report?.changes.join('\n') ?? '',
    };
    const empty = view === 'Changes' && !typed.earlier.trim() ? NO_CHANGES : EMPTY[view];
    const shown = !report ? null : view === 'Map' ? (
        <ServiceMapView source={drawing} empty={NO_MAP} onFit={setFit} />
    ) : view === 'Resources' && rows.length ? (
        <DataTable columns={COLUMNS} rows={rows} report />
    ) : view === 'Changes' && report.changes.length ? (
        <CodeSurface>
            <DiffLines lines={report.changes} numbered={false} wrap />
        </CodeSurface>
    ) : view === 'Problems' && report.findings.length ? (
        <CodeSurface pad="none">
            <FindingList
                findings={report.findings.map((one) => ({
                    ...one,
                    place: t('Line {{a}}', { a: one.line }),
                    onOpen: () => goTo(one.line),
                }))}
            />
        </CodeSurface>
    ) : (
        <CodeSurface>{empty ? <ResultEmpty {...empty} /> : null}</CodeSurface>
    );
    return (
        <ToolWorkspace
            fitPercent={fit}
            exactFormats
            run={run}
            guide={setup.guide}
            secrets={secrets}
            onSecret={(key, value) => setSecrets((current) => ({ ...current, [key]: value }))}
            state={
                !state || state === 'ready'
                    ? run.status === 'error'
                        ? 'error'
                        : run.status === 'work'
                          ? 'work'
                          : 'ready'
                    : state
            }
            states={states}
            title={title}
            tasks={tasks ?? [{ label: title }]}
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                items: (definition?.downloads ?? []).map((label) => ({
                    label,
                    onSelect: () => {
                        if (run.status === 'ready' && report)
                            downloadResult(title, label, report, report.report);
                    },
                })),
            }}
            main={(size) => (
                <TextXformMain
                    size={size}
                    tool={{
                        input: [],
                        result: (report?.report ?? '').split('\n'),
                        resultTitle: view,
                        summary,
                        loads: setup.work,
                    }}
                    view={report && { shown, copy: copied[view] ?? report.report }}
                    problem={run.status === 'error' ? run.error : undefined}
                    fallback={{ input: [], result: [], resultTitle: setup.resultTitle, summary }}
                    pasted={pasted}
                    onPaste={() => setPasted(true)}
                    editor={{
                        value: typed[open],
                        onChange: (text) => write(open, text),
                        waiting: setup.waiting,
                        label: file.name,
                        what: file.what,
                        filled: Boolean(typed.text.trim()),
                        jumpTo: jump,
                        onFile: async (chosen) => write(open, await readTextFile(chosen)),
                        tabs: (
                            <EditorTabs>
                                {FILES.map(({ key, name }) => (
                                    <EditorTab
                                        key={key}
                                        active={key === open}
                                        onClick={() => {
                                            setJump(undefined);
                                            setOpen(key);
                                        }}
                                    >
                                        {t(name)}
                                    </EditorTab>
                                ))}
                            </EditorTabs>
                        ),
                    }}
                />
            )}
            status={
                <>
                    <StatusNote>{summary}</StatusNote>
                    <BarSpacer />
                    {view === 'Map' ? (
                        <ZoomControl />
                    ) : (
                        <StatusNote>{t('Updates as you type')}</StatusNote>
                    )}
                </>
            }
        />
    );
}

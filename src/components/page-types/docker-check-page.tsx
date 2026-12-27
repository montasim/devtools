import { useMemo, useState } from 'react';

import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { ServiceMapView } from '@/components/page-types/service-map-view';
import { TextXformMain } from '@/components/page-types/text-xform-main';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { CodeSurface, StatusNote } from '@/components/ui/code';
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
import { serviceMap } from '@/lib/service-map';
import { readTextFile } from '@/lib/text-import';
import { useToolValuesStore } from '@/stores/tool-values';
import type { DockerReport } from '@/tools/dev/docker-check';
import { toolDefinition } from '@/tools/index';

const ID = 'docker-checker';

const FILES = [
    { key: 'text', name: 'Compose', what: 'a Compose file' },
    { key: 'dockerfile', name: 'Dockerfile', what: 'a Dockerfile' },
    { key: 'env', name: '.env', what: 'a .env file' },
] as const;

const NO_MAP = {
    title: 'The map of the services will appear here',
    hint: 'It needs a Compose file; a Dockerfile alone has no services',
};

type FileKey = (typeof FILES)[number]['key'];

const fileFor = (name: string): FileKey | undefined =>
    /(^|\.)env(\.|$)/i.test(name)
        ? 'env'
        : /dockerfile|containerfile/i.test(name)
          ? 'dockerfile'
          : /\.ya?ml$/i.test(name)
            ? 'text'
            : undefined;

const textOf = (value: unknown) => (typeof value === 'string' ? value : '');

export function DockerCheckPage({ title = 'Docker checker', tasks, state }: PageTypeProps) {
    const values = useOwnValues(ID);
    const store = useToolValuesStore((state) => state.set);
    const [secrets, setSecrets] = useTypedSecrets(ID);
    const [open, setOpen] = useState<FileKey>('text');
    const [jump, setJump] = useState<{ line: number; at: number }>();
    const [pasted, setPasted] = useState(false);
    const [fit, setFit] = useState(100);
    const typed = {
        text: textOf(secrets.text) || textOf(values.text),
        dockerfile: textOf(secrets.dockerfile) || textOf(values.dockerfile),
        env: textOf(secrets.env),
    };
    const [seen, setSeen] = useState(typed);
    if (seen.text !== typed.text || seen.dockerfile !== typed.dockerfile) {
        setSeen(typed);
        setOpen(seen.text !== typed.text ? 'text' : 'dockerfile');
    }
    const alone = !typed.text.trim();
    const input = alone ? typed.dockerfile : typed.text;
    const given = useMemo(
        () => ({
            ...values,
            env: typed.env,
            dockerfile: alone ? '' : typed.dockerfile,
        }),
        [values, typed.env, typed.dockerfile, alone],
    );
    const definition = toolDefinition(ID);
    const run = useToolRun(definition, input, given);
    const report = (run.status === 'ready' ? run.result : input.trim() && run.previous) as
        DockerReport | undefined;
    const setup = DEV_LIVE_PAGES[ID];
    const file = FILES.find(({ key }) => key === open) ?? FILES[0];
    const map = values.view === 'Service map';
    const write = (key: FileKey, text: string) => {
        setJump(undefined);
        const held = key === 'env' || isPrivateKey(text);
        setSecrets((current) => ({ ...current, [key]: held ? text : '' }));
        if (key !== 'env') store(ID, key, held ? '' : text);
    };
    const summary = run.summary.join(' · ') || setup.hint;
    const states: ToolStates = {
        work: { title: setup.work, steps: [{ label: setup.work, seconds: 0.5 }] },
        error: runMessage(run),
        warning: { title: 'Long text', detail: 'Results update after you stop typing.' },
    };
    const goTo = (name: string, line: number) => {
        const key = FILES.find((one) => one.name === name)?.key ?? 'text';
        setOpen(key === 'dockerfile' && !typed.dockerfile.trim() ? 'text' : key);
        setJump({ line: line - 1, at: (jump?.at ?? 0) + 1 });
    };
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
                        resultTitle: map ? 'Service map' : setup.resultTitle,
                        summary,
                        loads: setup.work,
                    }}
                    view={
                        report && {
                            shown: map ? (
                                <ServiceMapView
                                    source={serviceMap(report.services)}
                                    empty={NO_MAP}
                                    onFit={setFit}
                                />
                            ) : report.findings.length ? (
                                <CodeSurface pad="none">
                                    <FindingList
                                        findings={report.findings.map((one) => ({
                                            ...one,
                                            place: t('{{a}} line {{b}}', {
                                                a: one.file,
                                                b: one.line,
                                            }),
                                            onOpen: () => goTo(one.file, one.line),
                                        }))}
                                    />
                                </CodeSurface>
                            ) : (
                                <CodeSurface>
                                    <ResultEmpty
                                        title="No problems found"
                                        hint="These checks read the files only. They don’t build the image or start anything."
                                    />
                                </CodeSurface>
                            ),
                            copy: map ? serviceMap(report.services) : report.report,
                        }
                    }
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
                        filled: Boolean(input.trim()),
                        jumpTo: jump,
                        onFile: async (chosen) => {
                            const own = fileFor(chosen.name);
                            const text = await readTextFile(
                                own ? new File([chosen], chosen.name) : chosen,
                            );
                            const key = own ?? open;
                            write(key, text);
                            setOpen(key);
                        },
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
                                        {name}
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
                    {map ? <ZoomControl /> : <StatusNote>{t('Updates as you type')}</StatusNote>}
                </>
            }
        />
    );
}

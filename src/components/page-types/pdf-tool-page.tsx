import { useMemo, useState } from 'react';

import { PdfMarkStage, type PdfTouch } from '@/components/page-types/pdf-mark-stage';
import { PdfOrderActions } from '@/components/page-types/pdf-order-actions';
import { PdfOrderGrid } from '@/components/page-types/pdf-order-grid';
import { PdfPagePick } from '@/components/page-types/pdf-page-pick';
import { PdfPassword } from '@/components/page-types/pdf-password';
import { PdfReport } from '@/components/page-types/pdf-report';
import { PdfSealed } from '@/components/page-types/pdf-sealed';
import { PdfToolDetails } from '@/components/page-types/pdf-tool-details';
import { PdfToolMain } from '@/components/page-types/pdf-tool-main';
import { pdfToolSetup } from '@/components/page-types/pdf-tool-setups';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { BackToAll } from '@/components/ui/stage-steps';
import { Pane, StatusNote } from '@/components/ui/code';
import { PdfPages } from '@/components/ui/document-preview';
import { DropZone } from '@/components/ui/state';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { BarSpacer, Canvas, ZoomControl } from '@/components/ui/workspace';
import { useChatResult } from '@/hooks/use-chat-result';
import { useDroppedFiles } from '@/hooks/use-dropped-files';
import { useOpenedFiles } from '@/hooks/use-opened-files';
import { usePdfFiles } from '@/hooks/use-pdf-files';
import { usePdfJob } from '@/hooks/use-pdf-job';
import { useKeptSteps } from '@/hooks/use-kept-steps';
import { usePdfMarks } from '@/hooks/use-pdf-marks';
import { usePickedValue } from '@/hooks/use-picked-value';
import { usePdfOrder } from '@/hooks/use-pdf-order';
import { useSettled } from '@/hooks/use-settled';
import { useToolHelp } from '@/hooks/use-tool-help';
import { pickFile } from '@/hooks/use-tool-shortcuts';
import { runMessage, useToolRun } from '@/hooks/use-tool-run';
import { chosenLabel } from '@/lib/file-paths';
import { pdfDownloads, pdfFiles } from '@/lib/pdf-downloads';
import { pdfMessage } from '@/lib/pdf-view';
import { imagePages } from '@/lib/pdf-image-pages';
import { byteLabel } from '@/lib/text-counts';
import { useChosenFiles } from '@/stores/chosen-files';
import { useToolValuesStore, type ToolValue } from '@/stores/tool-values';
import { ToolError } from '@/tools/define';
import { readsScans, SCAN_TITLE } from '@/tools/pdf/read-options';
import { toolDefinition } from '@/tools/index';
import { PDF_MARKS, type PdfMark, type PdfMarkKind } from '@/tools/pdf/options';
import type { PdfResult } from '@/tools/pdf/report';
import { t } from '@/lib/language';

const NO_VALUES: Record<string, ToolValue> = {};
const SETTLE_MS = 300;
const NO_FILES: File[] = [];
const NO_SECRETS: Record<string, ToolValue> = {};
const KEEP_LOCK = new Set(['unlock-pdf', 'change-pdf-password']);
const MAKES_LOCK = new Set(['protect-pdf', 'change-pdf-password']);
const PASSWORDS = new Set([...KEEP_LOCK, ...MAKES_LOCK, 'restrict-pdf-permissions']);

const READS_SCANS = new Set([
    'pdf-to-text',
    'pdf-to-html',
    'pdf-to-markdown',
    'pdf-to-word',
    'pdf-to-excel',
    'pdf-to-powerpoint',
    'pdf-to-epub',
]);

const LEFT_LABEL: Record<string, string> = {
    'redact-pdf': 'Mark',
    'sign-pdf': 'Place',
    'pdf-screenshot': 'Page',
    order: 'Pages',
    pick: 'Pages',
    marks: 'Edit',
};

export function PdfToolPage({ id, title, tasks, state }: PageTypeProps & { id: string }) {
    const tool = toolDefinition(id);
    const setup = useMemo(() => pdfToolSetup(id), [id]);
    const { view: kindOfView } = setup;
    const saved = useToolValuesStore((store) => store.tools[id] ?? NO_VALUES);
    const chosenFiles = useOpenedFiles(id);
    const [secrets, setSecrets] = useState(NO_SECRETS);
    const code =
        id === 'html-to-pdf' && typeof saved.source === 'string' ? saved.source.trim() : '';
    const given = useMemo(
        () =>
            chosenFiles.length
                ? chosenFiles.slice(0, setup.most)
                : code
                  ? [new File([code], 'page.html', { type: 'text/html' })]
                  : [],
        [chosenFiles, setup, code],
    );
    const opened = usePdfFiles(given, !KEEP_LOCK.has(id), setup.pdf);
    const { files } = opened;
    const [file] = files;
    const doc = opened.docs[0]?.doc;
    const marks = usePdfMarks(id, setup.kinds || kindOfView === 'marks' ? file : undefined);
    const order = usePdfOrder(
        id,
        kindOfView === 'order' ? files : NO_FILES,
        opened.docs.map((one) => one?.doc),
    );
    const [more, setMore] = useState<Partial<PdfMark>>({});
    const [picture, setPicture] = useState<File>();
    const [edits, setEdits] = useState<{ file?: File; values: Record<string, string> }>({
        values: {},
    });
    const noteEdits = useKeptSteps(id, '$details', file, setEdits);
    const [turned, setTurned] = useState<{ file?: File; page: number }>({ page: 1 });
    const [left, setLeft] = useState(true);
    const [refused, setRefused] = useState<{ title: string; detail: string }>();
    const [asCode, setAsCode] = useState(false);
    const [chosen, setChosen] = useState<number>();
    const [fit, setFit] = useState(75);
    const page = turned.file === file ? turned.page : 1;
    const setPage = (next: number) => setTurned({ file, page: next });
    const writing = id === 'pdf-metadata-viewer' && saved.metadataAction === 'Write';
    const known = usePdfJob('pdf-metadata-viewer', writing ? file : undefined);
    const details = useMemo(
        () =>
            Object.fromEntries(
                (known?.result?.table?.rows ?? []).map(([label = '', value = '']) => [
                    label.toLowerCase(),
                    edits.file === file && edits.values[label.toLowerCase()] !== undefined
                        ? (edits.values[label.toLowerCase()] ?? '')
                        : value === 'Not set'
                          ? ''
                          : value,
                ]),
            ),
        [known, edits, file],
    );
    const screenshot = id === 'pdf-screenshot';
    const stamping = id === 'add-watermark' && saved.kind === 'Image';
    const region = marks.crops[page - 1];
    const extra = useMemo<Record<string, unknown>>(() => {
        if (kindOfView === 'order') return { order: order.order };
        if (screenshot) return { page, regions: region ? [region] : [] };
        if (kindOfView === 'marks') return marks.extra;
        if (writing) return details;
        return {};
    }, [kindOfView, order.order, screenshot, page, region, marks.extra, writing, details]);
    const values = useMemo(() => ({ ...saved, ...secrets, ...extra }), [saved, secrets, extra]);
    const settled = useSettled(values, SETTLE_MS);
    usePickedValue(id, 'kind', () => {
        if (saved['crop-selected-page'] === true)
            useToolValuesStore.getState().set(id, 'crop-selected-page', false);
    });
    const broken = id === 'repair-pdf' ? undefined : opened.broken;
    const ready =
        files.length >= setup.least &&
        !opened.locked &&
        !broken &&
        (kindOfView !== 'order' || order.ready) &&
        (!writing || Boolean(known));
    const input = useMemo(
        () =>
            ready
                ? [
                      ...files,
                      ...(stamping && picture ? [picture] : []),
                      ...(kindOfView === 'marks' && !screenshot ? marks.pictures : []),
                  ]
                : undefined,
        [ready, files, stamping, picture, kindOfView, screenshot, marks.pictures],
    );
    const run = useToolRun(tool, input, settled);
    const result = (run.status === 'ready' ? run.result : run.previous) as PdfResult | undefined;
    useChatResult(
        run.status === 'work'
            ? 'work'
            : run.status === 'ready' && result
              ? () => pdfFiles(result)
              : undefined,
    );
    const name = title ?? id;
    const setFiles = (next: File[]) => {
        setChosen(undefined);
        setRefused(undefined);
        setLeft(true);
        useChosenFiles.getState().choose(id, next.slice(0, setup.most));
    };
    const addFiles = (picked: File[]) => {
        const base = setup.most === 1 ? [] : chosenFiles.length ? given : [];
        void imagePages(setup.view === 'order' ? picked : [], picked).then(
            (fresh) => setFiles([...base, ...fresh]),
            (error: unknown) =>
                setRefused(
                    error instanceof ToolError
                        ? { title: error.message, detail: error.detail }
                        : { title: 'That file can’t be added', detail: 'It may be damaged.' },
                ),
        );
    };
    const choose = () =>
        new Promise<boolean>((resolve) =>
            pickFile(
                (picked) => {
                    addFiles(picked);
                    resolve(true);
                },
                setup.most > 1,
                setup.accept,
            ),
        );
    const drop = {
        ...setup.drop,
        icon: setup.icon,
        multiple: setup.most > 1,
        onFiles: addFiles,
        onChoose: choose,
        onUrl: (picked: File) => addFiles([picked]),
    };
    const takesCode = id === 'html-to-pdf';
    const message = runMessage(run);
    const waiting =
        PASSWORDS.has(id) &&
        !secrets.newPassword &&
        !secrets.currentPassword &&
        !secrets.ownerPassword;
    const askingPages =
        (kindOfView === 'pick' && !String(saved.range ?? '').trim()) || (stamping && !picture);
    const needsMore = files.length > 0 && files.length < setup.least;
    const readScans = () => useToolValuesStore.getState().set(id, 'readText', 'Scanned pages too');
    const better = useToolHelp()(id, files);
    const canReadScans = READS_SCANS.has(id) && !readsScans(saved);
    const states: ToolStates = {
        drop,
        work: { title: setup.work, steps: [{ label: setup.work, seconds: 2 }] },
        error: refused
            ? { ...refused, action: 'Choose another', onAction: () => void choose() }
            : broken
              ? {
                    ...pdfMessage(broken),
                    action: better?.label ?? 'Choose another',
                    onAction: better?.run ?? (() => void choose()),
                }
              : needsMore
                ? {
                      title: 'Add the scan of the backs',
                      detail: t('{{a}} has the fronts. Add the PDF with the backs.', {
                          a: files[0]?.name ?? 'The first PDF',
                      }),
                      tone: 'info',
                      action: 'Choose PDF',
                      onAction: () => void choose(),
                  }
                : canReadScans && run.error?.title === SCAN_TITLE
                  ? { ...message, action: 'Read scanned pages', onAction: readScans }
                  : run.error?.action
                    ? message
                    : waiting || askingPages
                      ? { ...message, tone: 'info' }
                      : PASSWORDS.has(id) || setup.view !== 'result'
                        ? message
                        : { ...message, action: 'Choose another', onAction: () => void choose() },
        warning: { title: 'Check the PDF', detail: 'Some of its pages can’t be used.' },
    };
    const shownState =
        state && state !== 'ready'
            ? state
            : refused
              ? 'error'
              : !files.length
                ? takesCode
                    ? 'ready'
                    : 'empty'
                : opened.locked
                  ? 'ready'
                  : broken || needsMore || run.status === 'error'
                    ? 'error'
                    : run.status === 'work' && !result && kindOfView === 'result'
                      ? 'work'
                      : 'ready';
    useDroppedFiles(shownState !== 'empty', addFiles);
    const kind: PdfMarkKind | undefined =
        kindOfView !== 'marks' || screenshot
            ? undefined
            : setup.kinds?.length === 1
              ? setup.kinds[0]
              : (PDF_MARKS.find((one) => one === saved.kind) ?? setup.kinds?.[0] ?? 'Text');
    const cropping = screenshot || saved['crop-selected-page'] === true;
    const touch: PdfTouch = cropping
        ? { mode: 'crop' }
        : kind && !(kind === 'Image' && more.asset === undefined)
          ? { mode: 'mark', kind, more: kind === 'Image' || kind === 'Signature' ? more : {} }
          : { mode: 'none' };
    const canSwap =
        setup.pdf &&
        ['result', 'pick', 'order', 'marks'].includes(kindOfView) &&
        files.length > 0 &&
        !MAKES_LOCK.has(id);
    const showLeft = canSwap && (kindOfView === 'result' ? !left : left);
    const swap = canSwap ? (
        <ToggleGroup
            type="single"
            value={showLeft ? 'left' : 'result'}
            onValueChange={(next) => {
                if (!next) return;
                setLeft(kindOfView === 'result' ? next !== 'left' : next === 'left');
                setChosen(undefined);
            }}
            aria-label={t('Show')}
        >
            <ToggleGroupItem value="left">
                {LEFT_LABEL[id] ?? LEFT_LABEL[kindOfView] ?? t('Original')}
            </ToggleGroupItem>
            <ToggleGroupItem value="result">{t('Result')}</ToggleGroupItem>
        </ToggleGroup>
    ) : result?.html ? (
        <ToggleGroup
            type="single"
            value={asCode ? 'code' : 'page'}
            onValueChange={(next) => next && setAsCode(next === 'code')}
            aria-label={t('Show')}
        >
            <ToggleGroupItem value="page">{t('Page')}</ToggleGroupItem>
            <ToggleGroupItem value="code">{t('Code')}</ToggleGroupItem>
        </ToggleGroup>
    ) : undefined;
    const made = result?.files.length ?? 0;
    const among = !showLeft && chosen !== undefined && made > 1;
    const downloads =
        run.status === 'ready' && result
            ? pdfDownloads(id, result, Number.parseInt(String(saved.dpi ?? 150), 10))
            : [];
    const bytes = given.reduce((sum, one) => sum + one.size, 0);
    const total = doc?.numPages ?? 0;
    const listed = !showLeft && (result?.files.length ?? 0) > 1 && chosen === undefined;
    const actions = (
        <>
            {showLeft && kindOfView === 'order' ? <PdfOrderActions order={order} /> : null}
            {among ? (
                <StatusNote>{t('{{a}} of {{b}}', { a: chosen + 1, b: made })}</StatusNote>
            ) : null}
            {swap}
        </>
    );
    return (
        <ToolWorkspace
            run={run}
            marking={showLeft}
            state={shownState}
            states={states}
            title={name}
            tasks={tasks ?? [{ label: name }]}
            file={
                given.length
                    ? {
                          name: chosenLabel(given),
                          detail: [
                              setup.pdf && files.length === 1 && total
                                  ? `${total} ${total === 1 ? 'page' : 'pages'}`
                                  : '',
                              byteLabel(bytes),
                          ]
                              .filter(Boolean)
                              .join(' · '),
                          icon: setup.icon,
                          onRemove: () => undefined,
                      }
                    : undefined
            }
            secrets={secrets}
            onSecret={(key, value) => setSecrets({ ...secrets, [key]: value })}
            exactFormats
            settingsFirst
            takesCode={takesCode}
            fitPercent={fit}
            guide={setup.guide}
            mainAction={{
                label: 'Download',
                disabled: !downloads.length,
                items: downloads.map((item) => ({
                    label: item.label,
                    onSelect: () => Promise.resolve(item.run()),
                })),
            }}
            main={(size) => {
                if (!files.length && takesCode) return <DropZone {...drop} />;
                if (opened.locked)
                    return (
                        <PdfPassword
                            key={opened.locked.name}
                            name={opened.locked.name}
                            problem={opened.problem}
                            busy={opened.busy}
                            onOpen={(password) => void opened.unlock(password)}
                        />
                    );
                if (!file || broken) return <Canvas>{null}</Canvas>;
                if (showLeft || (!result && setup.pdf) || (MAKES_LOCK.has(id) && !opened.sealed)) {
                    const label = files.length > 1 ? `${files.length} files` : file.name;
                    return (
                        <Pane
                            title={size === 'phone' && kindOfView === 'order' ? undefined : label}
                            titleSize="xs"
                            actions={actions}
                        >
                            {opened.sealed ? (
                                <Canvas>{null}</Canvas>
                            ) : kindOfView === 'order' ? (
                                <PdfOrderGrid files={files} order={order} size={size} />
                            ) : kindOfView === 'pick' ? (
                                <PdfPagePick
                                    file={file}
                                    total={total}
                                    range={String(saved.range ?? '')}
                                    size={size}
                                    onRange={(range) =>
                                        useToolValuesStore.getState().set(id, 'range', range)
                                    }
                                />
                            ) : kindOfView === 'marks' ? (
                                <PdfMarkStage
                                    file={file}
                                    page={page}
                                    marks={marks}
                                    touch={touch}
                                    onPage={setPage}
                                />
                            ) : (
                                <PdfPages file={file} />
                            )}
                        </Pane>
                    );
                }
                if (!result) return null;
                if (MAKES_LOCK.has(id)) return <PdfSealed name={file.name} />;
                return (
                    <PdfToolMain
                        result={result}
                        source={
                            setup.pdf && ['report', 'words'].includes(kindOfView) ? file : undefined
                        }
                        size={size}
                        chosen={chosen}
                        code={asCode}
                        actions={actions}
                        report={
                            kindOfView === 'report' ? (
                                <PdfReport
                                    table={result.table}
                                    details={
                                        writing
                                            ? {
                                                  values: details,
                                                  onChange: (key, value) => {
                                                      const next = {
                                                          file,
                                                          values: {
                                                              ...(edits.file === file
                                                                  ? edits.values
                                                                  : {}),
                                                              [key]: value,
                                                          },
                                                      };
                                                      noteEdits(edits, next);
                                                      setEdits(next);
                                                  },
                                              }
                                            : undefined
                                    }
                                />
                            ) : undefined
                        }
                        lead={
                            among ? (
                                <BackToAll label="All files" onBack={() => setChosen(undefined)} />
                            ) : undefined
                        }
                        onOpen={setChosen}
                        onFit={setFit}
                    />
                );
            }}
            status={
                result && files.length && !opened.locked ? (
                    <>
                        {listed || (showLeft && ['pick', 'order'].includes(kindOfView)) ? null : (
                            <ZoomControl />
                        )}
                        <StatusNote
                            tone={run.status === 'ready' ? (result.tone ?? 'muted') : 'muted'}
                        >
                            {result.status[0]}
                        </StatusNote>
                        <BarSpacer />
                        <StatusNote>
                            {[
                                result.status[1],
                                result.files.length && !/\d [KM]?B\b/.test(result.status[1] ?? '')
                                    ? byteLabel(
                                          result.files.reduce((sum, one) => sum + one.blob.size, 0),
                                      )
                                    : '',
                            ]
                                .filter(Boolean)
                                .join(' · ')}
                        </StatusNote>
                    </>
                ) : undefined
            }
            inspectorLabel="Details"
            keepInspector
            inspector={
                given.length && !opened.locked ? (
                    <PdfToolDetails
                        id={id}
                        setup={setup}
                        files={files}
                        doc={doc}
                        result={result}
                        kind={cropping ? undefined : kind}
                        marks={marks}
                        more={more}
                        page={page}
                        stamp={stamping ? { picture } : undefined}
                        scans={canReadScans && result?.tone === 'warning'}
                        showForm={saved['fill-form-fields'] === true}
                        onMore={setMore}
                        onPage={setPage}
                        onStamp={setPicture}
                        onScans={readScans}
                        onFiles={setFiles}
                        onAdd={() => void choose()}
                    />
                ) : undefined
            }
        />
    );
}

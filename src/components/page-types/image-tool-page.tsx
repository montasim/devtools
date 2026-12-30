import { useMemo, useState } from 'react';

import { FilesSavedPage } from '@/components/page-types/files-saved-page';
import { ImageToolDetails } from '@/components/page-types/image-tool-details';
import { ImageToolMain } from '@/components/page-types/image-tool-main';
import { imageToolSetup } from '@/components/page-types/image-tool-setups';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { StatusNote } from '@/components/ui/code';
import { Pane } from '@/components/ui/code';
import { DropZone } from '@/components/ui/state';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { BarSpacer, ZoomControl } from '@/components/ui/workspace';
import { BackToAll } from '@/components/ui/stage-steps';
import { useChatResult } from '@/hooks/use-chat-result';
import { useDroppedFiles } from '@/hooks/use-dropped-files';
import { useImageMarks } from '@/hooks/use-image-marks';
import { useOpenedFiles } from '@/hooks/use-opened-files';
import { useSettled } from '@/hooks/use-settled';
import { useSourcePicture } from '@/hooks/use-source-picture';
import { pickFile } from '@/hooks/use-tool-shortcuts';
import { runMessage, useToolRun } from '@/hooks/use-tool-run';
import { chosenLabel } from '@/lib/file-paths';
import { imageDownloads, madeFiles } from '@/lib/image-downloads';
import { byteLabel } from '@/lib/text-counts';
import { useChosenFiles } from '@/stores/chosen-files';
import { useSavedReports } from '@/stores/saved-reports';
import { useToolValuesStore, type ToolValue } from '@/stores/tool-values';
import { toolDefinition } from '@/tools/index';
import type { ImageResult } from '@/tools/images/report';
import { t } from '@/lib/language';

const NO_VALUES: Record<string, ToolValue> = {};
const SETTLE_MS = 160;
const NO_TOGGLE = new Set(['image-viewer', 'image-dimensions', 'exif-viewer', 'svg-to-png']);

export function ImageToolPage({ id, title, tasks, state }: PageTypeProps & { id: string }) {
    const tool = toolDefinition(id);
    const setup = useMemo(() => imageToolSetup(id), [id]);
    const saved = useToolValuesStore((store) => store.tools[id] ?? NO_VALUES);
    const chosenFiles = useOpenedFiles(id);
    const savedReport = useSavedReports((store) => store.reports[id]);
    const code = id === 'svg-to-png' && typeof saved.source === 'string' ? saved.source.trim() : '';
    const files = useMemo(
        () =>
            chosenFiles.length
                ? chosenFiles.slice(0, setup.most)
                : code
                  ? [new File([code], 'drawing.svg', { type: 'image/svg+xml' })]
                  : [],
        [chosenFiles, setup, code],
    );
    const [chosenView, setView] = useState<string>();
    const uncropped = id === 'image-cropper' && (saved.ratio ?? 'Original') === 'Original';
    const view = chosenView ?? (uncropped ? 'original' : 'result');
    const [opened, setOpened] = useState<number>();
    const [fit, setFit] = useState(100);
    const single = files.length === 1 ? files[0] : undefined;
    const compares = setup.most === 2;
    const canToggle = Boolean(single) && !compares && !NO_TOGGLE.has(id);
    const original = useSourcePicture(
        single,
        (canToggle && view === 'original') || setup.marks !== undefined,
    );
    const { marks, extra } = useImageMarks(id, setup.marks, single, original?.blob, saved);
    const values = useMemo(() => ({ ...saved, ...extra }), [saved, extra]);
    const settled = useSettled(values, SETTLE_MS);
    const run = useToolRun(tool, files.length ? files : undefined, settled);
    const result = (run.status === 'ready' ? run.result : run.previous) as ImageResult | undefined;
    useChatResult(
        run.status === 'work'
            ? 'work'
            : run.status === 'ready' && result
              ? () => madeFiles(result)
              : undefined,
    );
    const name = title ?? id;
    const setFiles = (next: File[]) => {
        setOpened(undefined);
        useChosenFiles.getState().choose(id, next.slice(0, setup.most));
    };
    const addFiles = (more: File[]) =>
        setFiles(setup.most === 1 ? more : [...(chosenFiles.length ? files : []), ...more]);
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
        onUrl: (file: File) => addFiles([file]),
    };
    const message = runMessage(run);
    const needsMore = files.length > 0 && files.length < setup.least;
    const states: ToolStates = {
        drop,
        work: { title: setup.work, steps: [{ label: setup.work, seconds: 2 }] },
        error: needsMore
            ? {
                  title: compares ? 'Add the second image' : 'Add another image',
                  detail: t('{{a}} is open. {{b}} needs at least two images.', {
                      a: files[0]?.name ?? 'One image',
                      b: compares ? 'Comparing' : name,
                  }),
                  tone: 'info',
                  action: 'Choose images',
                  onAction: () => void choose(),
              }
            : run.error?.action
              ? message
              : { ...message, action: 'Choose another', onAction: () => void choose() },
        warning: { title: 'Check the images', detail: 'Some of them can’t be used.' },
    };
    const takesCode = id === 'svg-to-png';
    const shownState =
        state && state !== 'ready'
            ? state
            : !files.length
              ? takesCode
                  ? 'ready'
                  : 'empty'
              : run.status === 'error'
                ? 'error'
                : run.status === 'work' && !result
                  ? 'work'
                  : 'ready';
    useDroppedFiles(shownState === 'ready' || shownState === 'work', addFiles);
    const downloads = run.status === 'ready' && result ? imageDownloads(id, result, single) : [];
    const chosen = opened !== undefined && result?.files[opened] ? opened : undefined;
    const among = chosen !== undefined && (result?.files.length ?? 0) > 1;
    const gridded =
        !result?.pair && !result?.shown && (result?.files.length ?? 0) > 1 && chosen === undefined;
    const toggled = canToggle && view === 'original';
    const marking = setup.markOn === 'original' ? toggled : !toggled;
    const markLabel =
        setup.markOn === 'original' && marks
            ? marks.kind === 'pick'
                ? 'Pick color'
                : marks.kind === 'area'
                  ? 'Choose area'
                  : 'Mark areas'
            : 'Original';
    if (savedReport && !chosenFiles.length)
        return <FilesSavedPage id={id} saved={savedReport} title={title} tasks={tasks} />;
    const bytes = files.reduce((sum, file) => sum + file.size, 0);
    const actions =
        canToggle && !result?.shown ? (
            <ToggleGroup
                type="single"
                value={view}
                onValueChange={(next) => next && setView(next)}
                aria-label={t('Show')}
            >
                <ToggleGroupItem value="result">{t('Result')}</ToggleGroupItem>
                <ToggleGroupItem value="original">{markLabel}</ToggleGroupItem>
            </ToggleGroup>
        ) : among ? (
            <StatusNote>
                {t('{{a}} of {{b}}', { a: (chosen ?? 0) + 1, b: result?.files.length ?? 0 })}
            </StatusNote>
        ) : undefined;
    const shownName =
        result?.files.length === 1 ? result.files[0]?.name : result?.files[chosen ?? -1]?.name;
    return (
        <ToolWorkspace
            run={run}
            state={shownState}
            states={states}
            title={name}
            tasks={tasks ?? [{ label: name }]}
            file={
                files.length
                    ? {
                          name: chosenLabel(files),
                          detail: byteLabel(bytes),
                          icon: setup.icon,
                          onRemove: () => undefined,
                      }
                    : undefined
            }
            exactFormats
            settingsFirst
            marking={toggled}
            takesCode={takesCode}
            fitPercent={fit}
            guide={setup.guide}
            mainAction={{
                label: 'Download',
                items: downloads.map((item) => ({
                    label: item.label,
                    onSelect: () => Promise.resolve(item.run()),
                })),
            }}
            main={(size) => {
                if (!files.length && takesCode) return <DropZone {...drop} />;
                if (!result) return null;
                const main = (
                    <ImageToolMain
                        id={id}
                        result={result}
                        size={size}
                        chosen={chosen}
                        source={toggled ? original : undefined}
                        marks={marking || result.shown ? marks : undefined}
                        action={String(run.options.objectAction ?? '')}
                        compare={{
                            mode: String(saved.mode ?? 'Slider'),
                            position: Number(saved.position ?? 50),
                            onPosition: (position) =>
                                useToolValuesStore.getState().set(id, 'position', position),
                        }}
                        onOpen={setOpened}
                        onFit={setFit}
                    />
                );
                return result.shown ? (
                    main
                ) : (
                    <Pane
                        title={
                            shownName ??
                            (compares
                                ? 'Comparison'
                                : t('{{a}} images', { a: result.files.length }))
                        }
                        titleSize="xs"
                        lead={
                            among ? (
                                <BackToAll label="All images" onBack={() => setOpened(undefined)} />
                            ) : undefined
                        }
                        actions={actions}
                    >
                        {main}
                    </Pane>
                );
            }}
            status={
                result ? (
                    <>
                        {gridded || result.shown === 'text' ? null : <ZoomControl />}
                        <StatusNote tone={result.tone ?? 'muted'}>{result.status[0]}</StatusNote>
                        <BarSpacer />
                        <StatusNote>{result.status[1]}</StatusNote>
                    </>
                ) : undefined
            }
            inspectorLabel="Details"
            keepInspector
            inspector={
                files.length ? (
                    <ImageToolDetails
                        setup={setup}
                        files={files}
                        result={result}
                        marks={marks}
                        action={result?.found ? String(run.options.objectAction ?? '') : undefined}
                        onFiles={setFiles}
                        onAdd={() => void choose()}
                    />
                ) : undefined
            }
        />
    );
}

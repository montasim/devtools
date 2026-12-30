import { MusicNote01Icon, Video01Icon } from '@hugeicons/core-free-icons';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { AudioPreview } from '@/components/page-types/audio-preview';
import { FilesSavedPage } from '@/components/page-types/files-saved-page';
import { ImageToolGrid } from '@/components/page-types/image-tool-grid';
import { ImageToolStage } from '@/components/page-types/image-tool-stage';
import { ImageToolText } from '@/components/page-types/image-tool-text';
import { MediaToolDetails } from '@/components/page-types/media-tool-details';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { VideoPreview } from '@/components/page-types/video-preview';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { BackToAll, ResultSteps } from '@/components/ui/stage-steps';
import { Pane, PaneRow, StatusNote } from '@/components/ui/code';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { BarSpacer } from '@/components/ui/workspace';
import { useChatResult } from '@/hooks/use-chat-result';
import { useDroppedFiles } from '@/hooks/use-dropped-files';
import { useMediaFacts } from '@/hooks/use-media-facts';
import { useMediaPlayer } from '@/hooks/use-media-player';
import { useOpenedFiles } from '@/hooks/use-opened-files';
import { useSettled } from '@/hooks/use-settled';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { fingerprintOf, runMessage, useToolRun } from '@/hooks/use-tool-run';
import { pickFile } from '@/hooks/use-tool-shortcuts';
import { FILE_LIMITS } from '@/lib/file-limits';
import { chosenLabel } from '@/lib/file-paths';
import { mediaDownloads } from '@/lib/media-downloads';
import { clock, originalView } from '@/lib/media-edit';
import { byteLabel } from '@/lib/text-counts';
import { ownFields } from '@/lib/tool-settings';
import { useChosenFiles } from '@/stores/chosen-files';
import { useSavedReports } from '@/stores/saved-reports';
import { useToolValuesStore, type ToolValue } from '@/stores/tool-values';
import { idleContext } from '@/tools/define';
import { toolDefinition } from '@/tools/index';
import { VIDEO_EDITS } from '@/tools/media/index';
import type { MediaMade } from '@/tools/media/report';
import { t } from '@/lib/language';

const NO_VALUES: Record<string, ToolValue> = {};
const SETTLE_MS = 250;
const JOINER = 'audio-joiner';
const MOST_JOINED = 50;
const EDITS = new Set(VIDEO_EDITS);
const filesOf = (made: MediaMade) =>
    made.files.map(({ name, blob }) => new File([blob], name, { type: blob.type }));

const VIDEO_TYPES = 'video/*,.mkv,.mov,.m4v,.ts';
const AUDIO_TYPES = 'audio/*,.m4a,.flac,.opus,.aac';
const BOTH_TYPES = `${AUDIO_TYPES},${VIDEO_TYPES}`;

const plannedLabel = (id: string, format: string, name: string) => {
    if (id === 'video-to-gif') return 'GIF (.gif)';
    const webm = format === 'WebM' || (format !== 'MP4' && /\.webm$/i.test(name));
    return webm ? 'WebM (.webm)' : 'MP4 (.mp4)';
};

export function MediaToolPage({ title, tasks, state }: PageTypeProps) {
    const id = useToolIdentity()?.id ?? 'trim-video';
    const tool = toolDefinition(id);
    const film = tool?.output === 'video';
    const joins = id === JOINER;
    const words = id === 'speech-to-text';
    const edits = EDITS.has(id);
    const saved = useToolValuesStore((store) => store.tools[id] ?? NO_VALUES);
    const savedReport = useSavedReports((store) => store.reports[id]);
    const chosenFiles = useOpenedFiles(id);
    const files = useMemo(
        () => chosenFiles.slice(0, joins ? MOST_JOINED : 1),
        [chosenFiles, joins],
    );
    const [first] = files;
    const settled = useSettled(saved, SETTLE_MS);
    const values = useMemo(
        () => ({
            ...Object.fromEntries(ownFields(id).map((field) => [field.key, field.i])),
            ...(edits ? saved : settled),
        }),
        [id, edits, saved, settled],
    );
    const key = useMemo(() => fingerprintOf([files, values]), [files, values]);
    const [wanted, setWanted] = useState('');
    const enough = files.length >= (joins ? 2 : 1);
    const asked = enough && (!edits || wanted === key);
    const run = useToolRun(tool, asked ? files : undefined, values);
    const made = (
        run.status === 'ready' ? run.result : asked && !edits ? run.previous : undefined
    ) as MediaMade | undefined;
    const saving = useRef('');
    useEffect(() => {
        if (run.status !== 'ready' || saving.current !== key) return;
        saving.current = '';
        void mediaDownloads(id, run.result as MediaMade)[0]?.run();
    }, [run, key, id]);

    const [chosenView, setView] = useState<string>();
    const [opened, setOpened] = useState<number>();
    const [madeFirst] = made?.files ?? [];
    const madeSound = made?.kind === 'audio' || made?.kind === 'video';
    const playable = useMemo(
        () =>
            madeFirst && madeSound
                ? new File([madeFirst.blob], madeFirst.name, { type: madeFirst.blob.type })
                : undefined,
        [madeFirst, madeSound],
    );
    const view = chosenView ?? (id === 'audio-trimmer' ? 'original' : 'result');
    const shows = view === 'result' && Boolean(madeFirst);
    const played = shows ? playable : first;
    const player = useMediaPlayer(played);
    const own = useMediaFacts(first, shows ? undefined : player);
    const look = originalView(id, values, own);

    useChatResult(
        run.status === 'work'
            ? 'work'
            : run.status === 'ready' && made?.files.length
              ? () => filesOf(made)
              : edits && first && tool
                ? async () => filesOf((await tool.run(files, values, idleContext())) as MediaMade)
                : undefined,
    );
    const name = title ?? id;
    const setFiles = (next: File[]) => {
        setOpened(undefined);
        useChosenFiles.getState().choose(id, next.slice(0, joins ? MOST_JOINED : 1));
    };
    const addFiles = (more: File[]) => setFiles(joins ? [...files, ...more] : more);
    const accept = film
        ? VIDEO_TYPES
        : words || joins || id === 'audio-inspector'
          ? BOTH_TYPES
          : AUDIO_TYPES;
    const choose = () =>
        new Promise<boolean>((resolve) =>
            pickFile(
                (picked) => {
                    addFiles(picked);
                    resolve(true);
                },
                joins,
                accept,
            ),
        );
    const message = runMessage(run);
    const states: ToolStates = {
        drop: {
            icon: film ? Video01Icon : MusicNote01Icon,
            title: film
                ? 'Drop a video'
                : joins
                  ? 'Drop audio files'
                  : words
                    ? 'Drop a recording to transcribe'
                    : 'Drop an audio file',
            detail: film
                ? 'MP4, WebM, MOV or MKV. It stays on this device.'
                : 'MP3, WAV, M4A, OGG or FLAC. It stays on this device.',
            action: film ? 'Choose video' : 'Choose audio',
            limit: film
                ? id === 'video-metadata-cleaner'
                    ? FILE_LIMITS.cleanVideo
                    : FILE_LIMITS.video
                : FILE_LIMITS.audio,
            multiple: joins,
            onFiles: addFiles,
            onChoose: choose,
        },
        work: {
            title: words
                ? 'Turning speech into text'
                : film
                  ? 'Working on the video'
                  : 'Working on the sound',
            steps: [{ label: 'Working', seconds: 2 }],
        },
        error: !enough
            ? {
                  title: 'Add another recording',
                  detail: t('{{a}} is open. Joining needs at least two.', {
                      a: first?.name ?? 'One file',
                  }),
                  tone: 'info',
                  action: 'Choose audio',
                  onAction: () => void choose(),
              }
            : run.error?.action
              ? message
              : { ...message, action: 'Choose another', onAction: () => void choose() },
        warning: { title: 'Check this first', detail: made?.warning ?? '' },
    };
    const shownState =
        state && state !== 'ready'
            ? state
            : !first
              ? 'empty'
              : !enough || run.status === 'error'
                ? 'error'
                : run.status === 'work' && !made
                  ? 'work'
                  : made?.warning
                    ? 'warning'
                    : 'ready';
    useDroppedFiles(shownState !== 'empty', addFiles);
    const make = useCallback(() => {
        saving.current = key;
        setWanted(key);
        setView('result');
    }, [key]);
    const downloads = made && run.status === 'ready' ? mediaDownloads(id, made) : [];
    const items =
        edits && !downloads.length && first
            ? [{ label: plannedLabel(id, String(values.format), first.name), onSelect: make }]
            : downloads.map((item) => ({
                  label: item.label,
                  onSelect: () => Promise.resolve(item.run()),
              }));
    if (savedReport && !first)
        return <FilesSavedPage id={id} saved={savedReport} title={title} tasks={tasks} />;
    const pictures = made?.files.map((file) => ({ width: 0, height: 0, ...file })) ?? [];
    const picture = pictures.length === 1 ? pictures[0] : pictures[opened ?? -1];
    const among = shows && Boolean(picture) && pictures.length > 1;
    const facts: [string, string][] = first
        ? [
              ['Name', first.name],
              ['Size', byteLabel(first.size)],
              ['Length', `${own.seconds.toFixed(2)} s`],
              ...(own.width
                  ? [['Picture', `${own.width} × ${own.height}`] as [string, string]]
                  : []),
          ]
        : [];
    const actions = (
        <>
            {among ? (
                <StatusNote>
                    {t('{{a}} of {{b}}', { a: (opened ?? 0) + 1, b: pictures.length })}
                </StatusNote>
            ) : null}
            {madeFirst && !joins ? (
                <ToggleGroup
                    type="single"
                    value={view}
                    onValueChange={(next) => next && setView(next)}
                    aria-label={t('Show')}
                >
                    <ToggleGroupItem value="result">{t('Result')}</ToggleGroupItem>
                    <ToggleGroupItem value="original">{t('Original')}</ToggleGroupItem>
                </ToggleGroup>
            ) : null}
        </>
    );
    return (
        <ToolWorkspace
            run={edits && run.status === 'empty' ? undefined : run}
            state={shownState}
            states={states}
            title={name}
            tasks={tasks ?? [{ label: name }]}
            file={
                first
                    ? {
                          name: chosenLabel(files),
                          detail: byteLabel(files.reduce((sum, file) => sum + file.size, 0)),
                          icon: film ? Video01Icon : MusicNote01Icon,
                          onRemove: () => undefined,
                      }
                    : undefined
            }
            exactFormats
            mainAction={{ label: 'Download', items }}
            main={(size) => {
                if (!first) return null;
                if (made?.text && made.texts?.[0])
                    return (
                        <PaneRow>
                            <Pane title={first.name} titleSize="xs">
                                <AudioPreview size={size} file={first} player={player} />
                            </Pane>
                            <ImageToolText
                                text={{ ...made.texts[0], label: 'Transcript', content: made.text }}
                                wrap
                            />
                        </PaneRow>
                    );
                return (
                    <Pane
                        title={
                            shows
                                ? pictures.length > 1 && !picture
                                    ? t('{{a}} frames', { a: pictures.length })
                                    : (picture?.name ?? madeFirst?.name)
                                : first.name
                        }
                        titleSize="xs"
                        lead={
                            among ? (
                                <BackToAll label="All frames" onBack={() => setOpened(undefined)} />
                            ) : undefined
                        }
                        actions={actions}
                    >
                        {shows && made?.kind === 'image' ? (
                            picture ? (
                                <ResultSteps
                                    at={opened}
                                    total={pictures.length}
                                    noun="frame"
                                    onOpen={setOpened}
                                >
                                    <ImageToolStage picture={picture} />
                                </ResultSteps>
                            ) : (
                                <ImageToolGrid files={pictures} size={size} onOpen={setOpened} />
                            )
                        ) : !played ? null : (shows ? made?.kind === 'video' : film) ? (
                            <VideoPreview
                                size={size}
                                file={played}
                                player={player}
                                view={
                                    shows ? originalView('', {}, { ...player, seconds: 0 }) : look
                                }
                            />
                        ) : (
                            <AudioPreview
                                size={size}
                                file={played}
                                player={player}
                                range={shows ? undefined : look.range}
                            />
                        )}
                    </Pane>
                );
            }}
            status={
                <>
                    <StatusNote tone={made?.warning ? 'warning' : 'muted'}>
                        {made?.status[0] ??
                            (player.failed
                                ? t('This browser can’t play this file here')
                                : edits
                                  ? t('Set it up, then press Download to make it')
                                  : run.error?.consent
                                    ? t('Download the model to start')
                                    : run.status === 'error'
                                      ? t('Not made yet')
                                      : t('Working'))}
                    </StatusNote>
                    <BarSpacer />
                    <StatusNote>
                        {made?.status[1] ??
                            `${clock(own.seconds, 1)} · ${byteLabel(first?.size ?? 0)}`}
                    </StatusNote>
                </>
            }
            inspectorLabel="Details"
            keepInspector
            inspector={
                first ? (
                    <MediaToolDetails
                        files={files}
                        made={made}
                        facts={facts}
                        onFiles={setFiles}
                        onAdd={joins ? () => void choose() : undefined}
                    />
                ) : undefined
            }
        />
    );
}

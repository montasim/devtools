import { ImportDialog } from '@/features/json/components/import-dialog';
import { ArrowDown01Icon, ArrowUp01Icon, Cancel01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import {
    RemoveSourceFile,
    SourceFileList,
    SourceFileName,
} from '@/features/security/components/file-source';
import { Setting } from '@/features/design/setting';
import type { DesignValues } from '@/features/design/specs';
import { PaneImportButton } from '@/features/json/components/editor-panel';
import { CopyChip } from '@/features/json/components/result/cards-view';
import { FileDropZone, formatImportLimit } from '@/features/library/file-drop-zone';
import { useIncomingFile } from '@/features/library/file-handoff';
import { downloadFile } from '@/features/security/components/local-file-page';
import { WORKSPACE_DROP_ZONE } from '@/features/security/components/layout';
import {
    Banner,
    Canvas,
    InspectorSection,
    KeyValue,
    ModeLayout,
    StatusSpacer,
    WorkCard,
} from '@/components/workspace/mode';
import { StatusNote } from '@/features/security/components/split-mode';
import { formatBytes } from '@/features/json/engine/inspect';
import { saveFile } from '@/lib/download';
import { Empty, Motion, SplitDownload } from '@/features/security/components/security-ui';
import type { Operation } from '@/features/security/components/security-workspace';
import { WorkSkeleton } from '@/features/security/components/skeletons';
import { ModelNote, ModelProgress, useModelAction } from '@/features/ai/model-download';
import { useModel } from '@/features/ai/models';
import { ValueRows } from '@/features/utilities/components/kit';
import { synthesizeAudio } from './audio-generators';
import { processAudio, wavFile } from './audio-processing';
import { mediaStamp, type MediaDimensions, type MediaOutput, type MediaStep } from './media-output';
import { audioSummary, Preview } from './media-preview';
import {
    VIDEO_AUDIO,
    isMediaGenerator,
    isRecorder,
    isVideoWorkflow,
    mediaDefaults,
    mediaFields,
    mediaSlug,
    mediaValues,
    type MediaGenerator,
    type MediaRecorderTool,
    type MediaTask,
    type MediaWorkflow,
} from './media-workflows';
import { useMediaRecording } from './use-media-recording';
import { AudioTrack, TrackSwitch, useTrackAudio } from './audio-track';
import { processVideo } from './video-media';
import { recordingMime } from './browser-recording';

const audioTypes = 'audio/*,.wav,.mp3,.m4a,.flac,.ogg,.opus,.aac,.aiff';
const videoTypes = 'video/*,.mp4,.webm,.mov,.m4v,.mkv,.avi,.3gp';
/** The trim export's bitrate: the recorder's 1800 kbps video default and about 128 kbps audio. */
const EXPORT_KBPS = 1800 + 128;

/** 1:36.0: a timeline position. */
const clock = (seconds: number) =>
    Math.floor(seconds / 60) + ':' + (seconds % 60).toFixed(1).padStart(4, '0');

/**
 * Frames per second: the media times of a dozen frames of muted playback, rounded to the common
 * rates. 0 when the browser can't tell.
 */
async function measureFps(video: HTMLVideoElement) {
    video.muted = true;
    const times: number[] = [];
    try {
        await video.play();
        await new Promise<void>((done) => {
            const timeout = window.setTimeout(done, 1500);
            const step = (_: number, frame: VideoFrameCallbackMetadata) => {
                times.push(frame.mediaTime);
                if (times.length >= 12) {
                    window.clearTimeout(timeout);
                    done();
                } else video.requestVideoFrameCallback(step);
            };
            video.requestVideoFrameCallback(step);
        });
    } catch {
        return 0;
    } finally {
        video.pause();
    }
    const gaps = times
        .slice(1)
        .map((time, i) => time - times[i])
        .filter((gap) => gap > 0);
    if (gaps.length < 3) return 0;
    // The median gap: steady against a dropped or doubled frame
    const fps = 1 / gaps.sort((x, y) => x - y)[Math.floor(gaps.length / 2)];
    const common = [23.976, 24, 25, 29.97, 30, 48, 50, 59.94, 60, 120];
    const near = common.find((rate) => Math.abs(rate - fps) < 0.6);
    return near ?? Math.round(fps);
}

/** A local media file's length and frame size, read from its metadata only. */
function useMediaInfo(file?: File) {
    const [info, setInfo] = useState<{
        file: File;
        duration: number;
        width: number;
        height: number;
        /** Frames per second, measured by playing a moment of the video muted (0 until known). */
        fps: number;
    }>();
    useEffect(() => {
        if (!file) return;
        const url = URL.createObjectURL(file);
        const element = document.createElement(file.type.startsWith('video/') ? 'video' : 'audio');
        element.preload = 'metadata';
        element.onloadedmetadata = () => {
            const base = {
                file,
                duration: Number.isFinite(element.duration) ? element.duration : 0,
                width: element instanceof HTMLVideoElement ? element.videoWidth : 0,
                height: element instanceof HTMLVideoElement ? element.videoHeight : 0,
                fps: 0,
            };
            setInfo(base);
            if (element instanceof HTMLVideoElement && 'requestVideoFrameCallback' in element)
                void measureFps(element).then((fps) => fps && setInfo({ ...base, fps }));
        };
        element.src = url;
        return () => {
            element.removeAttribute('src');
            URL.revokeObjectURL(url);
        };
    }, [file]);
    return info?.file === file ? info : undefined;
}

/** The timeline under the monitor: the kept range between its Start and End handles. */
function TrimTimeline({
    duration,
    start,
    end,
    change,
    track,
}: {
    duration: number;
    start: number;
    end: number;
    change: (key: 'start' | 'end', value: number) => void;
    /** What the track shows (an audio waveform or spectrogram); empty for video. */
    track?: React.ReactNode;
}) {
    const stop = end > 0 ? Math.min(end, duration) : duration;
    const percent = (value: number) => (value / duration) * 100 + '%';
    return (
        <div data-guide="media-timeline" className="grid gap-2">
            <div
                className={cn(
                    'relative overflow-hidden rounded-md border border-line bg-surface-2',
                    track ? 'h-16' : 'h-9',
                )}
            >
                {track}
                {/* Outside the selection is dimmed; the kept range sits between yellow edges */}
                <div
                    className="absolute inset-y-0 left-0 bg-black/35"
                    style={{ width: percent(start) }}
                />
                <div
                    className="absolute inset-y-0 right-0 bg-black/35"
                    style={{ width: percent(Math.max(0, duration - stop)) }}
                />
                <div
                    className="absolute inset-y-0 border-x-4 border-amber-400"
                    style={{ left: percent(start), width: percent(Math.max(0, stop - start)) }}
                />
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
                <label className="grid gap-1">
                    Start · {clock(start)}
                    <input
                        type="range"
                        min={0}
                        max={duration}
                        step={0.01}
                        value={Math.min(start, duration)}
                        onChange={(event) =>
                            change('start', Math.min(Number(event.target.value), stop - 0.01))
                        }
                        className="accent-amber-500"
                    />
                </label>
                <label className="grid gap-1">
                    End · {clock(stop)}
                    <input
                        type="range"
                        min={0}
                        max={duration}
                        step={0.01}
                        value={stop}
                        onChange={(event) => {
                            const value = Math.max(Number(event.target.value), start + 0.01);
                            // The file's end is stored as 0, as the End field means
                            change('end', value >= duration ? 0 : value);
                        }}
                        className="accent-amber-500"
                    />
                </label>
            </div>
            <div className="flex justify-between text-xs text-subtle tabular-nums">
                <span>0:00.0</span>
                <span>Selection {clock(Math.max(0, stop - start))}</span>
                <span>{clock(duration)}</span>
            </div>
        </div>
    );
}

function Result({
    task,
    result,
    error,
    working,
    label,
    loop,
    copy,
    controls,
    settings,
    actions,
    title = 'Result',
    empty,
    step,
    onRetry,
    inspector,
    status,
}: {
    /** Sections ahead of the result's Details (Source, Trim, Takes…). */
    inspector?: React.ReactNode;
    /** The status bar, when the page knows more than the result's summary. */
    status?: React.ReactNode;
    task: MediaTask;
    result?: MediaOutput;
    error?: string;
    working?: boolean;
    /** What the work is doing now, shown above the skeleton. */
    step?: MediaStep;
    onRetry?: () => void;
    label: string;
    loop?: boolean;
    copy?: string;
    dimensions?: MediaDimensions;
    controls?: React.ReactNode;
    settings?: React.ReactNode;
    actions?: React.ReactNode;
    title?: React.ReactNode;
    empty?: React.ReactNode;
}) {
    const slug = mediaSlug(task);
    const visual =
        isVideoWorkflow(slug) ||
        [
            'screen-recorder',
            'webcam-recorder',
            'waveform',
            'spectrogram',
            'audio-inspector',
        ].includes(slug);
    const formats =
        result?.files.map((file, index) => ({
            ...downloadFile(file),
            id: file.name,
            isDefault: index === 0,
        })) ?? [];
    const report = result?.rows?.map(({ label, value }) => label + ': ' + value).join('\n');
    return (
        <ModeLayout
            sheet={typeof title === 'string' ? title : 'Settings'}
            options={
                <>
                    {settings}
                    <span className="ml-auto flex flex-wrap items-center gap-2">
                        {actions}
                        {result && (copy || result.text || report) && (
                            <CopyChip
                                text={copy || result.text || report || ''}
                                what={copy ? 'preset' : result.text ? 'transcript' : 'report'}
                            />
                        )}
                        {result && !!formats.length && <SplitDownload formats={formats} />}
                    </span>
                </>
            }
            inspector={
                (inspector || !!result?.rows?.length) && (
                    <>
                        {inspector}
                        {!!result?.rows?.length && (
                            <InspectorSection title="Details">
                                {result.rows.map(({ label, value }) => (
                                    <KeyValue key={label} name={label}>
                                        {value}
                                    </KeyValue>
                                ))}
                            </InspectorSection>
                        )}
                    </>
                )
            }
            status={status ?? <span className="truncate">{result?.summary ?? label}</span>}
        >
            {controls && <div className="shrink-0 bg-surface empty:hidden">{controls}</div>}
            <Canvas className="flex-col items-stretch justify-start">
                <div data-guide="media-result" className="flex min-h-0 flex-1 flex-col">
                    {!working && !result && empty !== undefined ? (
                        <>
                            {error && (
                                <Banner
                                    tone="error"
                                    title="That didn’t work"
                                    action={
                                        onRetry && (
                                            <Button size="sm" onClick={onRetry}>
                                                Try again
                                            </Button>
                                        )
                                    }
                                >
                                    {error}
                                </Banner>
                            )}
                            {empty}
                        </>
                    ) : (
                        <Motion
                            className="relative flex min-w-0 flex-1 flex-col"
                            motionKey={
                                result?.summary +
                                '|' +
                                Boolean(working) +
                                '|' +
                                error +
                                '|' +
                                (result?.preview?.lastModified ?? '')
                            }
                        >
                            {working ? (
                                <WorkCard title={step?.label ?? label} done={step?.done} />
                            ) : error ? (
                                <Banner
                                    tone="error"
                                    title="That didn’t work"
                                    action={
                                        onRetry && (
                                            <Button size="sm" onClick={onRetry}>
                                                Try again
                                            </Button>
                                        )
                                    }
                                >
                                    {error}
                                </Banner>
                            ) : result ? (
                                <div className="m-auto grid w-[min(640px,100%)] gap-4 p-4">
                                    <Preview file={result.preview} loop={loop} />
                                    {result.text && (
                                        <p className="max-h-[50vh] overflow-auto rounded-lg border border-line bg-surface p-3 text-sm whitespace-pre-wrap">
                                            {result.text}
                                        </p>
                                    )}
                                    {!!result.rows?.length && !visual && (
                                        <ValueRows rows={result.rows} />
                                    )}
                                </div>
                            ) : (
                                <Empty task={task} title="The result will appear here">
                                    {label}
                                </Empty>
                            )}
                        </Motion>
                    )}
                </div>
            </Canvas>
        </ModeLayout>
    );
}

function Settings({
    slug,
    values,
    change,
}: {
    slug: MediaWorkflow;
    values: DesignValues;
    change: (key: string, value: string | number) => void;
}) {
    return (
        <>
            {mediaFields(slug)
                .filter(
                    ({ key }) =>
                        !(
                            slug === 'video-frames' &&
                            (key === 'interval' || key === 'end') &&
                            values.mode === 'Single frame'
                        ),
                )
                .map((field) => (
                    <Setting
                        key={field.key}
                        field={field}
                        value={values[field.key] ?? field.initial}
                        set={(value) => change(field.key, value)}
                    />
                ))}
        </>
    );
}

function MediaFiles({ task, slug }: { task: MediaTask; slug: MediaWorkflow }) {
    const multi = slug === 'audio-join';
    const videoSource = isVideoWorkflow(slug) || slug === 'extract-audio';
    const either = VIDEO_AUDIO.includes(slug);
    const accept = videoSource ? videoTypes : either ? audioTypes + ',' + videoTypes : audioTypes;
    const limit = videoSource ? 250_000_000 : 100_000_000;
    const [files, setFiles] = useState<File[]>([]);
    const [values, setValues] = useState(() => mediaDefaults(slug));
    const [result, setResult] = useState<MediaOutput>();
    const [dimensions, setDimensions] = useState<MediaDimensions>();
    const [error, setError] = useState('');
    const [working, setWorking] = useState(false);
    const [step, setStep] = useState<MediaStep>();
    const speechModel = useModel('speech');
    const [importOpen, setImportOpen] = useState(false);
    const active = useRef<AbortController>(null);
    useEffect(() => () => active.current?.abort(), []);
    function invalidate() {
        active.current?.abort();
        setWorking(false);
        setResult(undefined);
        setDimensions(undefined);
        setError('');
    }
    const inspector = slug === 'audio-inspector' || slug === 'video-metadata';
    function pick(incoming: File[]) {
        if (!incoming.length) return;
        const next = multi ? [...files, ...incoming] : incoming.slice(0, 1);
        invalidate();
        if (next.length > 20 || next.reduce((sum, file) => sum + file.size, 0) > limit) {
            setError(
                'Choose ' +
                    (multi ? 'up to 20 files totaling ' : 'a file of ') +
                    limit / 1_000_000 +
                    ' MB or less.',
            );
        } else if (next.some((file) => !file.size)) {
            setError('A selected file is empty. Choose a file with media content.');
        } else {
            setFiles(next);
            // Inspecting reads the file without changing it: show the report right away.
            if (inspector) void run(next);
        }
    }
    useIncomingFile(task, (file) => pick([file]));
    function move(index: number, direction: number) {
        invalidate();
        const next = [...files];
        [next[index], next[index + direction]] = [next[index + direction], next[index]];
        setFiles(next);
    }
    async function run(list = files) {
        const work = new AbortController();
        active.current?.abort();
        active.current = work;
        setWorking(true);
        setStep({ label: isVideoWorkflow(slug) ? 'Working on the video' : 'Reading the file' });
        setResult(undefined);
        setDimensions(undefined);
        setError('');
        const onStep = (next: MediaStep) => {
            if (!work.signal.aborted) setStep(next);
        };
        try {
            const clean = mediaValues(slug, values);
            if (slug === 'waveform' || slug === 'audio-inspector' || slug === 'spectrogram') {
                const size =
                    slug === 'spectrogram'
                        ? { width: 800, height: 390 }
                        : {
                              width: Number(clean.width ?? 1200),
                              height: Number(clean.height ?? 360),
                          };
                setDimensions(size);
            }
            const output = isVideoWorkflow(slug)
                ? await processVideo(slug, list[0], clean, work.signal, (size) => {
                      if (!work.signal.aborted) setDimensions(size);
                  })
                : await processAudio(slug, list, clean, work.signal, onStep);
            if (!work.signal.aborted) setResult(output);
        } catch (cause) {
            if (!work.signal.aborted) setError((cause as Error).message);
        } finally {
            if (!work.signal.aborted) setWorking(false);
        }
    }
    const label = videoSource ? 'video' : either ? 'media' : 'audio';
    const hasSettings = mediaFields(slug).length > 0;
    const info = useMediaInfo(files.length === 1 ? files[0] : undefined);
    const [trackMode, setTrackMode] = useState<'waveform' | 'spectrogram'>('waveform');
    const trims = ['start', 'end'].every((key) => mediaFields(slug).some((f) => f.key === key));
    const start = Number(values.start ?? 0);
    const end = Number(values.end ?? 0);
    const stop = info ? (end > 0 ? Math.min(end, info.duration) : info.duration) : 0;
    // Audio trims draw the sound under the selection (video keeps the plain timeline)
    const trackAudio = useTrackAudio(
        trims && !videoSource && files.length === 1 ? files[0] : undefined,
    );
    const change = (key: string, value: string | number) => {
        invalidate();
        setValues((current) => ({ ...current, [key]: value }));
    };
    const totalBytes = files.reduce((sum, file) => sum + file.size, 0);
    // What Trim writes: the browser's recorder at 30 fps and about 1.8 Mbps video plus its audio
    const exportFormat = (() => {
        try {
            return recordingMime(String(values.format ?? 'Auto')).startsWith('video/mp4')
                ? 'MP4'
                : 'WebM';
        } catch {
            return 'Not supported here';
        }
    })();
    const ready = files.length >= (multi ? 2 : 1);
    const headerFile = !result && !working && files.length === 1 ? files[0] : undefined;
    function remove(index: number) {
        invalidate();
        setFiles((current) => current.filter((_, i) => i !== index));
    }
    const speech = useModelAction('speech', 'Transcribe');
    const verb = inspector
        ? 'Inspect'
        : slug === 'transcribe'
          ? speech.label
          : slug === 'waveform' || slug === 'spectrogram' || slug === 'video-thumbnails'
            ? 'Generate'
            : slug === 'extract-audio' || slug === 'video-frames'
              ? 'Extract'
              : 'Process';
    const action = working ? (
        <Button size="sm" onClick={invalidate}>
            Cancel
        </Button>
    ) : (
        <Button
            variant="primary"
            size="sm"
            className="btn-accent"
            disabled={slug === 'transcribe' && speech.unsupported}
            onClick={() => void run()}
        >
            {verb}
        </Button>
    );
    const upload = (
        <div className={files.length ? 'flex' : 'flex min-h-64 flex-1 items-center'}>
            <FileDropZone
                className={WORKSPACE_DROP_ZONE}
                compact={files.length > 0}
                accept={accept}
                multiple={multi}
                onChooseFiles={pick}
                prompt={
                    multi
                        ? files.length
                            ? 'Drop more audio files'
                            : 'Drop audio files here'
                        : 'Drop ' + (label === 'audio' ? 'an ' : 'a ') + label + ' file here'
                }
                hint={
                    multi
                        ? `2–20 files · up to ${formatImportLimit(limit)} total`
                        : `Up to ${formatImportLimit(limit)}`
                }
            />
        </div>
    );
    return (
        <div
            className="flex h-full min-h-[420px] flex-col"
            data-enter-group
            onDragOver={(event) => {
                if (event.dataTransfer.types.includes('Files')) event.preventDefault();
            }}
            onDrop={(event) => {
                if (!event.dataTransfer.files.length) return;
                event.preventDefault();
                pick(Array.from(event.dataTransfer.files));
            }}
        >
            <ImportDialog
                open={importOpen}
                onOpenChange={setImportOpen}
                stayInTool
                title={multi ? 'Import audio files' : 'Import media'}
                into="this workspace"
                accept={accept}
                multiple={multi}
                maxBytes={limit}
                onFiles={pick}
            />
            <Result
                title={
                    headerFile ? (
                        <SourceFileName file={headerFile} />
                    ) : result || working ? (
                        'Result'
                    ) : (
                        'Source media'
                    )
                }
                actions={
                    <>
                        <PaneImportButton
                            guide="media-source"
                            onClick={() => setImportOpen(true)}
                        />
                        {headerFile && (
                            <RemoveSourceFile name={headerFile.name} onRemove={() => remove(0)} />
                        )}
                        {(working || (ready && !(inspector && result))) && action}
                    </>
                }
                empty={
                    !ready ? (
                        upload
                    ) : multi ? (
                        <Empty
                            task={task}
                            title={files.length > 1 ? 'Ready when you are' : 'Add another file'}
                        >
                            {files.length > 1
                                ? 'Put the files in order above, then select ' + verb + '.'
                                : 'Joining needs two or more files.'}
                        </Empty>
                    ) : (
                        <div className="m-auto grid w-[min(640px,100%)] gap-3 p-4">
                            <span className="text-xs text-subtle">Source</span>
                            <Preview file={files[0]} video={videoSource} />
                            {trims && !!info?.duration && (
                                <TrimTimeline
                                    duration={info.duration}
                                    start={start}
                                    end={end}
                                    change={change}
                                    track={
                                        trackAudio && (
                                            <AudioTrack audio={trackAudio} mode={trackMode} />
                                        )
                                    }
                                />
                            )}
                        </div>
                    )
                }
                settings={
                    ready &&
                    hasSettings && (
                        <div
                            data-guide="media-settings"
                            className="flex min-w-0 flex-wrap items-center gap-2"
                        >
                            <Settings slug={slug} values={values} change={change} />
                            {trackAudio && (
                                <TrackSwitch value={trackMode} onChange={setTrackMode} />
                            )}
                        </div>
                    )
                }
                inspector={
                    files.length > 0 && (
                        <>
                            <InspectorSection title={multi ? 'Sources' : 'Source'}>
                                {files.length === 1 && (
                                    <KeyValue name="Name">
                                        <span className="wrap-anywhere">{files[0].name}</span>
                                    </KeyValue>
                                )}
                                {multi && <KeyValue name="Files">{files.length}</KeyValue>}
                                {!!info?.duration && (
                                    <KeyValue name="Length">{clock(info.duration)}</KeyValue>
                                )}
                                {!!info?.width && (
                                    <KeyValue name="Pixels">
                                        {info.width} × {info.height}
                                    </KeyValue>
                                )}
                                <KeyValue name="Size">{formatBytes(totalBytes)}</KeyValue>
                            </InspectorSection>
                            {trims && videoSource && !!info?.duration && (
                                <InspectorSection title="Export">
                                    <KeyValue name="Format">{exportFormat}</KeyValue>
                                    <KeyValue name="Size">
                                        {info.width} × {info.height}
                                    </KeyValue>
                                    <KeyValue name="Frame rate">30 fps</KeyValue>
                                    <KeyValue name="File (estimated)">
                                        ≈{' '}
                                        {formatBytes(
                                            Math.round(
                                                (Math.max(0, stop - start) * EXPORT_KBPS * 1000) /
                                                    8,
                                            ),
                                        )}
                                    </KeyValue>
                                </InspectorSection>
                            )}
                            {trims && !!info?.duration && (
                                <InspectorSection title="Trim">
                                    <KeyValue name="Start">{clock(start)}</KeyValue>
                                    <KeyValue name="End">{clock(stop)}</KeyValue>
                                    <KeyValue name="Length">
                                        {clock(Math.max(0, stop - start))}
                                    </KeyValue>
                                </InspectorSection>
                            )}
                        </>
                    )
                }
                status={
                    <>
                        {error ? (
                            <StatusNote tone="err">{error}</StatusNote>
                        ) : working ? (
                            <StatusNote>{step?.label ?? 'Working on this device'}</StatusNote>
                        ) : result ? (
                            <StatusNote tone="ok">{result.summary}</StatusNote>
                        ) : ready ? (
                            <StatusNote>Ready · select {verb}</StatusNote>
                        ) : (
                            <StatusNote>
                                Drop {label === 'audio' ? 'an' : 'a'} {label} file; it stays on this
                                device
                            </StatusNote>
                        )}
                        {!!info?.duration && (
                            <span>
                                {info.height ? info.height + 'p · ' : ''}
                                {info.fps ? info.fps + ' fps · ' : ''}
                                {clock(info.duration)}
                            </span>
                        )}
                        {trims && !!info?.duration && (
                            <span>Selection {clock(Math.max(0, stop - start))}</span>
                        )}
                        <StatusSpacer />
                        {files.length > 0 && <span>{formatBytes(totalBytes)}</span>}
                    </>
                }
                controls={
                    <>
                        {slug === 'transcribe' && !!files.length && (
                            <div className="grid gap-2 px-4 pt-3 empty:hidden">
                                <ModelProgress id="speech" name="speech" />
                                {!working && !result && <ModelNote id="speech" />}
                            </div>
                        )}
                        {!headerFile && !!files.length && (
                            <SourceFileList count={files.length}>
                                <ul
                                    aria-label="Source files"
                                    className="sec-cascade max-h-36 overflow-y-auto divide-y divide-slate-100 border-y border-slate-100 dark:divide-white/10 dark:border-white/10"
                                >
                                    {files.map((file, index) => (
                                        <li
                                            key={file.name + '-' + index}
                                            className="flex min-w-0 items-center gap-2 px-4 py-2"
                                        >
                                            <span
                                                title={file.name}
                                                className="min-w-0 flex-1 truncate text-xs"
                                            >
                                                {file.name}
                                            </span>
                                            {multi && (
                                                <>
                                                    <Button
                                                        type="button"
                                                        size="icon-sm"
                                                        variant="ghost"
                                                        aria-label={'Move ' + file.name + ' up'}
                                                        disabled={!index}
                                                        onClick={() => move(index, -1)}
                                                    >
                                                        <HugeiconsIcon
                                                            icon={ArrowUp01Icon}
                                                            size={15}
                                                        />
                                                    </Button>
                                                    <Button
                                                        type="button"
                                                        size="icon-sm"
                                                        variant="ghost"
                                                        aria-label={'Move ' + file.name + ' down'}
                                                        disabled={index === files.length - 1}
                                                        onClick={() => move(index, 1)}
                                                    >
                                                        <HugeiconsIcon
                                                            icon={ArrowDown01Icon}
                                                            size={15}
                                                        />
                                                    </Button>
                                                </>
                                            )}
                                            <Button
                                                type="button"
                                                size="icon-sm"
                                                variant="ghost"
                                                aria-label={'Remove ' + file.name}
                                                onClick={() => remove(index)}
                                            >
                                                <HugeiconsIcon icon={Cancel01Icon} size={15} />
                                            </Button>
                                        </li>
                                    ))}
                                </ul>
                            </SourceFileList>
                        )}
                    </>
                }
                task={task}
                result={result}
                error={error}
                onRetry={files.length ? () => void run() : undefined}
                working={working}
                step={
                    // The model's own download is the step while it comes in
                    slug === 'transcribe' &&
                    (speechModel.status === 'downloading' || speechModel.status === 'preparing')
                        ? {
                              label:
                                  speechModel.status === 'preparing'
                                      ? 'Starting the speech model'
                                      : `Downloading the speech model · ${Math.round(speechModel.progress * 100)}%`,
                              done:
                                  speechModel.status === 'preparing'
                                      ? undefined
                                      : speechModel.progress,
                          }
                        : step
                }
                label={
                    working ? 'Processing local media' : 'Choose a file and select ' + verb + '.'
                }
                dimensions={dimensions}
            />
        </div>
    );
}

function Generator({
    task,
    slug,
    operation,
}: {
    task: MediaTask;
    slug: MediaGenerator;
    operation: Operation;
}) {
    const [values, setValues] = useState(() => {
        const saved = operation.initialInput || operation.text;
        try {
            return mediaValues(slug, JSON.parse(saved) ?? {});
        } catch {
            return mediaDefaults(slug);
        }
    });
    const [result, setResult] = useState<MediaOutput>();
    const [error, setError] = useState('');
    const preset = result ? JSON.stringify(values, null, 2) : undefined;
    function generate() {
        setError('');
        try {
            const settings = mediaValues(slug, values);
            const audio = synthesizeAudio(slug, settings);
            const sound = wavFile(audio, slug);
            const text = JSON.stringify(settings, null, 2);
            const json = new File([text], slug + '-preset.json', { type: 'application/json' });
            const summary = audioSummary(audio);
            setValues(settings);
            setResult({ summary, files: [sound, json], preview: sound });
            operation.publish({
                cards: [{ label: 'Preset', text }],
                text,
                shareText: text,
                shareOptions: { shareFormat: 'json' },
                title: operation.title + ' preset',
                file: json.name,
            });
        } catch (cause) {
            setResult(undefined);
            operation.clear();
            setError((cause as Error).message);
        }
    }
    return (
        <div className="flex h-full min-h-[420px] flex-col" data-enter-group>
            <Result
                actions={
                    <Button size="sm" variant="primary" onClick={generate}>
                        Generate
                    </Button>
                }
                settings={
                    <div
                        data-guide="media-settings"
                        className="flex min-w-0 flex-wrap items-center gap-2"
                    >
                        {' '}
                        <Settings
                            slug={slug}
                            values={values}
                            change={(key, value) => {
                                setValues({ ...values, [key]: value });
                                setResult(undefined);
                                setError('');
                                operation.clear();
                            }}
                        />
                    </div>
                }
                task={task}
                result={result}
                error={error}
                label="Select Generate to preview the sound."
                copy={preset}
                loop={slug === 'metronome'}
            />
        </div>
    );
}

function Recorder({ task, slug }: { task: MediaTask; slug: MediaRecorderTool }) {
    const [values, setValues] = useState(() => mediaDefaults(slug));
    const [result, setResult] = useState<MediaOutput>();
    // Every recording is a take, kept in this tab only (never saved or shared)
    const [takes, setTakes] = useState<MediaOutput[]>([]);
    const capture = useMediaRecording(slug, values, (take) => {
        setResult(take);
        if (take) setTakes((list) => [take, ...list]);
    });
    const preview = useRef<HTMLVideoElement>(null);
    useEffect(() => {
        if (preview.current) preview.current.srcObject = capture.preview ?? null;
    }, [capture.preview]);
    const live = capture.state === 'recording' || capture.state === 'paused';
    const settingsDisabled = capture.state !== 'idle';
    const source =
        slug === 'screen-recorder'
            ? 'screen'
            : slug === 'webcam-recorder'
              ? 'camera'
              : 'microphone';
    return (
        <div className="flex h-full min-h-[420px] flex-col" data-enter-group>
            <Result
                title="Recording"
                actions={
                    live ? (
                        <>
                            <Button size="sm" onClick={capture.pause}>
                                {capture.state === 'paused' ? 'Resume' : 'Pause'}
                            </Button>
                            <Button size="sm" variant="primary" onClick={capture.stop}>
                                Stop
                            </Button>
                        </>
                    ) : (
                        <Button
                            size="sm"
                            variant="primary"
                            disabled={settingsDisabled}
                            data-guide="media-source"
                            onClick={() => void capture.start()}
                        >
                            Start recording
                        </Button>
                    )
                }
                settings={
                    <fieldset
                        data-guide="media-settings"
                        disabled={settingsDisabled}
                        className="flex min-w-0 flex-wrap items-center gap-2 disabled:opacity-60"
                    >
                        <Settings
                            slug={slug}
                            values={values}
                            change={(key, value) => setValues({ ...values, [key]: value })}
                        />
                    </fieldset>
                }
                controls={
                    <>
                        {capture.preview && (
                            <div className="p-4">
                                <video
                                    ref={preview}
                                    aria-label="Live capture preview"
                                    autoPlay
                                    muted
                                    playsInline
                                    className="max-h-[48vh] w-full rounded-lg bg-slate-950"
                                />
                            </div>
                        )}
                        {live ? (
                            <div className="px-4 py-3 text-sm font-medium tabular-nums">
                                {capture.state === 'paused' ? 'Paused' : 'Recording'} ·{' '}
                                {mediaStamp(capture.elapsed / 1000)}
                            </div>
                        ) : capture.state === 'requesting' ? (
                            <WorkSkeleton
                                kind="image"
                                label="Waiting for recording permission"
                                image={{ width: 352, height: 156 }}
                            />
                        ) : null}
                    </>
                }
                empty={
                    capture.state !== 'idle' ? null : (
                        <Empty task={task} title={'Record your ' + source}>
                            Start recording and allow access when your browser asks.
                        </Empty>
                    )
                }
                inspector={
                    <InspectorSection title="Takes">
                        {takes.length ? (
                            <ul className="grid gap-1">
                                {takes.map((take, index) => (
                                    <li
                                        key={take.files[0]?.name + '-' + index}
                                        className="flex items-center gap-2"
                                    >
                                        <span className="min-w-0 flex-1 truncate">
                                            Take {takes.length - index} · {take.summary} ·{' '}
                                            {formatBytes(take.files[0]?.size ?? 0)}
                                        </span>
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            aria-label={'Download take ' + (takes.length - index)}
                                            onClick={() =>
                                                take.files[0] &&
                                                saveFile(take.files[0], take.files[0].name)
                                            }
                                        >
                                            Save
                                        </Button>
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <p className="m-0 text-subtle">
                                Each recording you make is listed here until you close this tab.
                            </p>
                        )}
                    </InspectorSection>
                }
                status={
                    <>
                        {capture.error ? (
                            <StatusNote tone="err">{capture.error}</StatusNote>
                        ) : live ? (
                            <StatusNote tone="ok">
                                {capture.state === 'paused' ? 'Paused' : 'Recording'} ·{' '}
                                {mediaStamp(capture.elapsed / 1000)}
                            </StatusNote>
                        ) : capture.state === 'encoding' ? (
                            <StatusNote>Saving the take</StatusNote>
                        ) : (
                            <StatusNote>Nothing is uploaded; takes live in this tab</StatusNote>
                        )}
                        <StatusSpacer />
                        {takes.length > 0 && (
                            <span>
                                {takes.length} {takes.length === 1 ? 'take' : 'takes'}
                            </span>
                        )}
                    </>
                }
                task={task}
                result={capture.state === 'idle' ? result : undefined}
                error={capture.error}
                working={capture.state === 'encoding'}
                label="Preparing recording"
            />
        </div>
    );
}

export default function MediaWorkflowPage({
    task,
    operation,
}: {
    task: MediaTask;
    operation: Operation;
}) {
    const slug = mediaSlug(task);
    if (isRecorder(slug)) return <Recorder task={task} slug={slug} />;
    if (isMediaGenerator(slug)) return <Generator task={task} slug={slug} operation={operation} />;
    return <MediaFiles task={task} slug={slug} />;
}

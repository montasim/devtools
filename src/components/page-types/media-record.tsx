import { Camera01Icon, ComputerVideoIcon, Mic01Icon } from '@hugeicons/core-free-icons';

import { CaptureStatus } from '@/components/page-types/capture-status';
import { SignalPlayer } from '@/components/page-types/signal-player';

import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { SignalPlot, type SignalKind } from '@/components/ui/signal-plot';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { TakeItem, TakeList } from '@/components/ui/media';
import { DropZone } from '@/components/ui/state';
import { SettingControl } from '@/components/ui/tool-settings';
import { Text } from '@/components/ui/typography';
import { BarSpacer, Canvas, InspectorSection } from '@/components/ui/workspace';
import type { HistorySeed } from '@/lib/tool-history';
import { ownFields, settingsFor } from '@/lib/tool-settings';
import { downloadBlob } from '@/lib/download';
import { uniqueNames, wav, zip } from '@/lib/file-formats';
import { signalAudio, signalStereo } from '@/lib/signal';
import { useOwnValues } from '@/hooks/use-own-values';
import type { CaptureKind } from '@/lib/recording';
import { useRecordings, type Take } from '@/stores/recordings';
import { MediaRecordStage } from '@/components/page-types/media-record-stage';

const SCREEN = 'screen-recorder';
const NO_TAKES: Take[] = [];

async function takesZip(takes: Take[]) {
    const names = uniqueNames(takes.map((take) => take.file));
    return zip(
        await Promise.all(
            takes.map(async (take, index) => ({
                name: names[index] ?? take.file,
                data: new Uint8Array(await take.blob.arrayBuffer()),
            })),
        ),
    );
}
const VOICE = 'voice-recorder';

const SIGNALS: Record<string, SignalKind> = {
    'frequency-sweep': 'sweep',
    'binaural-beats': 'binaural',
    'dtmf-tone-generator': 'dtmf',
    'tone-generator': 'tone',
    'white-noise-generator': 'noise',
};

const SIGNAL_GUIDE = {
    steps: [
        'Set the sound in the bar above; the plot and status follow',
        'Press Play to hear it',
        'Download it as WAV',
    ],
    tip: 'Start with a low volume, especially on headphones.',
};

type Capture = {
    preview: string;
    button: string;
    status: string;
    history: HistorySeed[];
    states: ToolStates;
    takesTitle: string;
    items: { label: string }[];
    guide: { steps: string[]; tip?: string };
};

const SCREEN_CAPTURE: Capture = {
    preview: 'Preview of the chosen screen',
    button: 'Start recording',
    status: 'Screen · {mic} · {systemAudio} · {format}',
    history: [
        { label: 'Pick the screen', kind: 'setting', minutesAgo: 12 },
        { label: 'Record take 1 · 1:12', kind: 'run', minutesAgo: 11 },
        { label: 'Record take 2 · 0:48', kind: 'run', minutesAgo: 6 },
        { label: 'Keep take 2', kind: 'edit', minutesAgo: 4 },
    ],
    states: {
        empty: (
            <DropZone
                kind="permission"
                icon={ComputerVideoIcon}
                title="Allow screen recording"
                detail="The browser asks which screen, window or tab to share. Nothing is recorded until you press the red button."
                action="Choose what to share"
            />
        ),
        work: {
            title: 'Saving the take',
            steps: [
                { label: 'Finish the recording', seconds: 1 },
                { label: 'Encode 0:48 of video', seconds: 3, total: 48, unit: 'time' },
                { label: 'Write the file', seconds: 1, total: 18, unit: 'MB' },
            ],
        },
        error: {
            title: 'Screen sharing was blocked',
            detail: 'The browser didn’t allow it. Allow screen recording for this site in its settings, then try again.',
            action: 'Try again',
        },
        warning: {
            title: 'Long recording',
            detail: '12 minutes so far, 410 MB. Takes are kept in memory; download it before it reaches about 2 GB.',
        },
    },
    takesTitle: 'Takes',
    items: [{ label: 'Latest take' }, { label: 'All takes' }],
    guide: {
        steps: [
            'Choose the video format, microphone and screen audio',
            'Press the red button and pick a screen, window or tab',
            'Stop, then download the take',
        ],
    },
};

const CAPTURES: Record<string, Capture> = {
    [SCREEN]: SCREEN_CAPTURE,
    'webcam-recorder': {
        preview: 'Your camera',
        button: 'Start recording',
        status: 'Camera 1280 × 720 · {mic} · {format}',
        history: [
            { label: 'Allow the camera', kind: 'setting', minutesAgo: 15 },
            { label: 'Record take 1 · 0:35', kind: 'run', minutesAgo: 14 },
            { label: 'Record take 2 · 0:22', kind: 'run', minutesAgo: 8 },
        ],
        states: {
            empty: (
                <DropZone
                    kind="permission"
                    icon={Camera01Icon}
                    title="Allow the camera"
                    detail="The browser asks which camera and microphone to use. Nothing is recorded until you press the red button."
                    action="Allow camera"
                />
            ),
            work: {
                title: 'Saving the take',
                steps: [
                    { label: 'Finish the recording', seconds: 1 },
                    { label: 'Encode 0:22 of video', seconds: 2, total: 22, unit: 'time' },
                    { label: 'Write the file', seconds: 1, total: 9, unit: 'MB' },
                ],
            },
            error: {
                title: 'The camera was blocked',
                detail: 'The browser didn’t allow it. Allow the camera for this site in its settings, then try again.',
                action: 'Try again',
            },
            warning: {
                title: 'Another app is using the camera',
                detail: 'Close the other app or pick another camera, then try again.',
            },
        },
        takesTitle: 'Takes',
        items: [{ label: 'Latest take' }, { label: 'All takes' }],
        guide: {
            steps: [
                'Allow the camera when the browser asks',
                'Choose the video format and whether to record the microphone',
                'Press the red button, stop, then download the take',
            ],
        },
    },
    'voice-recorder': {
        preview: 'Microphone level',
        button: 'Start recording',
        status: 'Microphone · {format}',
        history: [
            { label: 'Allow the microphone', kind: 'setting', minutesAgo: 20 },
            { label: 'Record take 1 · 1:05', kind: 'run', minutesAgo: 19 },
            { label: 'Record take 2 · 0:48', kind: 'run', minutesAgo: 7 },
        ],
        states: {
            empty: (
                <DropZone
                    kind="permission"
                    icon={Mic01Icon}
                    title="Allow the microphone"
                    detail="The browser asks which microphone to use. Nothing is recorded until you press the red button."
                    action="Allow microphone"
                />
            ),
            work: {
                title: 'Saving the take',
                steps: [
                    { label: 'Finish the recording', seconds: 1 },
                    { label: 'Encode 0:48 of audio', seconds: 1, total: 48, unit: 'time' },
                    { label: 'Write the file', seconds: 1 },
                ],
            },
            error: {
                title: 'The microphone was blocked',
                detail: 'The browser didn’t allow it. Allow the microphone for this site in its settings, then try again.',
                action: 'Try again',
            },
            warning: {
                title: 'Long recording',
                detail: 'An hour so far. Takes are kept in memory; download it before closing the tab.',
            },
        },
        takesTitle: 'Takes',
        items: [{ label: 'Latest take' }, { label: 'All takes' }],
        guide: {
            steps: [
                'Allow the microphone when the browser asks',
                'Choose the recording format',
                'Press the red button, stop, then download the take',
            ],
        },
    },
    'webcam-photo': {
        preview: 'Your camera',
        button: 'Take photo',
        status: '{delay} s countdown · {flipX} · 1280 × 720 JPG',
        history: [
            { label: 'Allow the camera', kind: 'setting', minutesAgo: 9 },
            { label: 'Take photo 1', kind: 'run', minutesAgo: 8 },
            { label: 'Take photo 2', kind: 'run', minutesAgo: 5 },
        ],
        states: {
            empty: (
                <DropZone
                    kind="permission"
                    icon={Camera01Icon}
                    title="Allow the camera"
                    detail="The browser asks which camera to use. Nothing is taken until you press the button."
                    action="Allow camera"
                />
            ),
            work: {
                title: 'Saving the photo',
                steps: [
                    { label: 'Capture the frame', seconds: 0.5 },
                    { label: 'Write the JPG', seconds: 1 },
                ],
            },
            error: {
                title: 'The camera was blocked',
                detail: 'The browser didn’t allow it. Allow the camera for this site in its settings, then try again.',
                action: 'Try again',
            },
            warning: {
                title: 'Another app is using the camera',
                detail: 'Close the other app or pick another camera, then try again.',
            },
        },
        takesTitle: 'Photos',
        items: [{ label: 'Latest photo' }, { label: 'All photos' }],
        guide: {
            steps: [
                'Allow the camera when the browser asks',
                'Set the countdown and mirroring',
                'Take the photo, then download it',
            ],
        },
    },
};

export function MediaRecordPage({ title = 'Screen recorder', tasks, state }: PageTypeProps) {
    const identity = useToolIdentity();
    const id = identity?.id ?? SCREEN;
    const signal = SIGNALS[id];
    const values = useOwnValues(id);
    const capture = CAPTURES[id] ?? SCREEN_CAPTURE;
    const example = !identity || !settingsFor(identity.id, identity.pageType);
    const fields = example ? ownFields(id) : undefined;
    const takes = useRecordings((store) => store.takes[id]) ?? NO_TAKES;
    const remove = useRecordings((store) => store.remove);
    const latest = takes[0];
    const kind: CaptureKind =
        id === VOICE
            ? 'voice'
            : id === 'webcam-photo'
              ? 'photo'
              : id === SCREEN
                ? 'screen'
                : 'camera';
    const downloads = latest
        ? capture.items.map((item, index) => ({
              label: item.label,
              onSelect:
                  index === 0
                      ? () => downloadBlob(latest.file, latest.blob)
                      : () =>
                            void takesZip(takes).then((blob) =>
                                downloadBlob(`${kind === 'photo' ? 'photos' : 'takes'}.zip`, blob),
                            ),
          }))
        : capture.items;
    return (
        <ToolWorkspace
            history={
                signal
                    ? [{ label: 'Change the sound', kind: 'setting', minutesAgo: 3 }]
                    : capture.history
            }
            state={state}
            states={capture.states}
            title={title}
            tasks={tasks ?? [{ label: title }]}
            canUndo
            exactFormats
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                items: signal
                    ? [
                          {
                              label: 'WAV (.wav)',
                              onSelect: () =>
                                  downloadBlob(
                                      `${id}.wav`,
                                      wav(
                                          signalAudio(signal, values),
                                          48_000,
                                          signalStereo(signal, values),
                                      ),
                                  ),
                          },
                      ]
                    : downloads,
            }}
            fields={fields}
            guide={signal ? SIGNAL_GUIDE : capture.guide}
            sheetTitle="Recording"
            options={
                fields ? (
                    <>
                        {fields.map((field) => (
                            <SettingControl key={field.key} field={field} place="strip" />
                        ))}
                    </>
                ) : undefined
            }
            main={(size) => (
                <Canvas align="column">
                    {signal ? (
                        <SignalPlot kind={signal} phone={size === 'phone'} />
                    ) : (
                        <MediaRecordStage
                            tool={id}
                            kind={kind}
                            label={capture.button}
                            idle={capture.preview}
                            size={size}
                        />
                    )}
                    {signal ? <SignalPlayer kind={signal} part="controls" /> : null}
                </Canvas>
            )}
            status={
                <>
                    {signal ? (
                        <SignalPlayer kind={signal} part="status" />
                    ) : (
                        <CaptureStatus status={capture.status} />
                    )}
                    <BarSpacer />
                    <Text size="inherit" tone="muted">
                        {signal ? 'Made on this device' : 'Kept in this tab until you close it'}
                    </Text>
                </>
            }
            inspectorLabel={signal ? 'Sound' : capture.takesTitle}
            inspector={
                signal ? (
                    <SignalPlayer kind={signal} part="side" />
                ) : (
                    <InspectorSection title={capture.takesTitle}>
                        {takes.length ? (
                            <TakeList>
                                {takes.map((take) => (
                                    <TakeItem
                                        key={take.name}
                                        label={`${take.name} · ${take.detail}`}
                                        url={take.url}
                                        audio={take.kind === 'audio'}
                                        onDownload={() => downloadBlob(take.file, take.blob)}
                                        onDelete={() => remove(id, take.name)}
                                    />
                                ))}
                            </TakeList>
                        ) : (
                            <Text size="inherit" tone="muted">
                                {kind === 'photo'
                                    ? 'No photos yet. Press the button to take one.'
                                    : 'No takes yet. Press the red button to record.'}
                            </Text>
                        )}
                    </InspectorSection>
                )
            }
        />
    );
}

import { MusicNote01Icon } from '@hugeicons/core-free-icons';

import { AudioPreview } from '@/components/page-types/audio-preview';
import { MediaResultStatus } from '@/components/page-types/media-result-status';
import { MEDIA_DOWNLOADS, MEDIA_TOOLS } from '@/components/page-types/media-tools';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { TranscriptLanguage } from '@/components/page-types/transcript-language';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { CodeBlock } from '@/components/ui/code';
import { SettingControl } from '@/components/ui/tool-settings';
import { Text } from '@/components/ui/typography';
import { BarSpacer, InspectorSection, KeyValue } from '@/components/ui/workspace';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import type { HistorySeed } from '@/lib/tool-history';
import { audioResult } from '@/lib/media-edit';
import { ownFields, settingsFor } from '@/lib/tool-settings';

const TRIM = 'media-workflow-audio-trim';
const INSPECTOR = 'media-workflow-audio-inspector';

const DROP: ToolStates['drop'] = {
    icon: MusicNote01Icon,
    title: 'Drop an audio file',
    detail: 'MP3, WAV, M4A, OGG, FLAC. It stays on this device.',
    action: 'Choose audio',
};

const TRANSCRIBE_STATES: ToolStates = {
    drop: DROP && {
        ...DROP,
        title: 'Drop a recording to transcribe',
        detail: 'MP3, WAV, M4A, OGG, FLAC. Speech is turned into text on this device.',
    },
    work: {
        title: 'Transcribing',
        steps: [
            { label: 'Download the speech model', seconds: 4, total: 40, unit: 'MB' },
            { label: 'Listen to the recording', seconds: 6, total: 185, unit: 'time' },
            { label: 'Write the transcript', seconds: 1 },
        ],
    },
    error: {
        title: 'No speech found',
        detail: 'screen.webm has no sound track, so there’s nothing to transcribe.',
        action: 'Choose another',
    },
    warning: {
        title: 'Long recording',
        detail: 'Over an hour of audio takes several minutes on this device. Keep the tab open.',
    },
};

const TRANSCRIBE_HISTORY: HistorySeed[] = [
    { label: 'Open voice-note.m4a', kind: 'open', minutesAgo: 40 },
    { label: 'Transcribe · 4 segments', kind: 'ai', minutesAgo: 38 },
    { label: 'Download SRT', kind: 'export', minutesAgo: 35 },
];

const TRANSCRIPT = [
    '0:04  Hi, it’s Sam. Quick update on the launch.',
    '0:41  The landing page is ready for review.',
    '1:26  Pricing is still waiting on finance.',
    '2:30  Let’s talk on Thursday at ten.',
];

export function MediaAudioPage({ title = 'Audio trimmer', tasks, state }: PageTypeProps) {
    const identity = useToolIdentity();
    const id = identity?.id ?? TRIM;
    const transcribe = id === 'media-workflow-transcribe';
    const example = !identity || !settingsFor(identity.id, identity.pageType);
    const fields = ownFields(id);
    const facts = MEDIA_TOOLS[id];
    const first = audioResult(id, Object.fromEntries(fields.map((field) => [field.key, field.i])));
    const states: ToolStates = transcribe
        ? TRANSCRIBE_STATES
        : {
              drop: DROP,
              work: {
                  title: id === INSPECTOR ? 'Reading the audio' : `Making ${first.file}`,
                  steps: [
                      { label: 'Decode the audio', seconds: 2 },
                      { label: 'Process the sound', seconds: 4, total: 185, unit: 'time' },
                      { label: `Write ${first.file}`, seconds: 1 },
                  ],
              },
              error: {
                  title: 'No audio found',
                  detail: 'screen.webm has no sound track, so there’s nothing to work on here.',
                  action: 'Choose another',
              },
              warning: {
                  title: 'Long recording',
                  detail: 'Over an hour of audio needs about 1 GB of memory. Keep the tab open.',
              },
          };
    return (
        <ToolWorkspace
            history={
                transcribe
                    ? TRANSCRIBE_HISTORY
                    : [
                          { label: 'Open voice-note.m4a', kind: 'open', minutesAgo: 40 },
                          id === INSPECTOR
                              ? { label: 'Read the audio details', kind: 'run', minutesAgo: 39 }
                              : { label: `Download ${first.file}`, kind: 'export', minutesAgo: 4 },
                      ]
            }
            state={state}
            states={states}
            title={title}
            tasks={tasks ?? [{ label: title }]}
            file={{
                name: 'voice-note.m4a',
                detail: '3:05 · 44.1 kHz · 4.4 MB',
                icon: MusicNote01Icon,
                onRemove: () => undefined,
            }}
            canUndo
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                items: (transcribe
                    ? ['TXT', 'SRT', 'VTT']
                    : (MEDIA_DOWNLOADS[id] ?? ['MP3', 'WAV', 'M4A'])
                ).map((label) => ({ label })),
            }}
            fields={example ? fields : undefined}
            guide={
                transcribe
                    ? undefined
                    : {
                          steps: [
                              'Drop an audio file; it stays on this device',
                              fields.length
                                  ? `Set ${fields
                                        .slice(0, 3)
                                        .map((field) => field.l)
                                        .join(', ')}; the waveform and status follow`
                                  : id === INSPECTOR
                                    ? 'Read the details in the side panel'
                                    : 'Nothing to set: play it to check the result',
                              id === INSPECTOR
                                  ? 'Download the details as JSON or text'
                                  : `Download ${first.file}`,
                          ],
                      }
            }
            options={
                example ? (
                    <>
                        {fields.map((field) => (
                            <SettingControl key={field.key} field={field} place="strip" />
                        ))}
                    </>
                ) : undefined
            }
            main={(size) => <AudioPreview size={size} />}
            status={
                transcribe ? (
                    <>
                        <Text size="inherit" tone="muted">
                            Mono · 44.1 kHz · peak −3.1 dB
                        </Text>
                        <BarSpacer />
                        <Text size="inherit" tone="muted">
                            <TranscriptLanguage />
                        </Text>
                    </>
                ) : (
                    <MediaResultStatus kind="audio" />
                )
            }
            inspectorLabel={transcribe ? 'Transcript' : (facts?.title ?? 'Details')}
            inspector={
                transcribe ? (
                    <InspectorSection title="Transcript">
                        <CodeBlock lines={TRANSCRIPT} wrap numbered={false} boxed />
                    </InspectorSection>
                ) : facts ? (
                    <InspectorSection title={facts.title}>
                        {facts.facts.map(([label, value]) => (
                            <KeyValue key={label} label={label}>
                                {value}
                            </KeyValue>
                        ))}
                    </InspectorSection>
                ) : undefined
            }
        />
    );
}

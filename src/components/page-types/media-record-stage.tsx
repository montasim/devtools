import { settingOf } from '@/components/page-types/pdf-run';
import {
    LevelMeter,
    CapturePreview,
    RecordButton,
    RecorderControls,
    Timecode,
    Track,
    Waveform,
} from '@/components/ui/media';
import { Notice } from '@/components/ui/state';
import { t } from '@/lib/language';
import type { WorkspaceSize } from '@/hooks/use-workspace-size';
import { useRecorder } from '@/hooks/use-recorder';
import { useToolValues } from '@/hooks/use-tool-values';
import { clockText, type CaptureKind } from '@/lib/recording';

const on = (value: unknown) => value === true || value === 'On';

export function MediaRecordStage({
    tool,
    kind,
    label,
    idle,
    size,
}: {
    tool: string;
    kind: CaptureKind;
    label: string;
    idle: string;
    size: WorkspaceSize;
}) {
    const values = useToolValues();
    const get = (key: string) => settingOf(values, key);
    const recorder = useRecorder(tool, kind, {
        format: String(get('format') ?? 'Auto'),
        mic: on(get('mic')),
        systemAudio: on(get('systemAudio')),
        delay: Number(get('delay') ?? 0),
        mirror: on(get('flipX')),
    });
    const busy = recorder.status === 'starting' || recorder.status === 'countdown';
    const level = recorder.levels.reduce((sum, value) => sum + value, 0) / recorder.levels.length;
    return (
        <>
            {recorder.error ? (
                <Notice
                    tone="error"
                    title="Couldn’t start"
                    detail={recorder.error}
                    action="Try again"
                    onAction={recorder.press}
                    onDismiss={recorder.dismiss}
                />
            ) : null}
            {kind === 'voice' ? (
                <Track kind="level">
                    <Waveform
                        bars={size === 'phone' ? 70 : 180}
                        seed={3}
                        levels={Array.from({ length: 180 }, (_, index) =>
                            Math.max(0.06, level * (0.6 + 0.4 * Math.abs(Math.sin(index / 3)))),
                        )}
                    />
                </Track>
            ) : (
                <CapturePreview
                    stream={recorder.stream}
                    size={size}
                    mirrored={kind === 'photo' && on(get('flipX'))}
                >
                    {t(idle)}
                </CapturePreview>
            )}
            <RecorderControls>
                <RecordButton
                    label={label}
                    recording={recorder.status === 'recording'}
                    busy={busy}
                    onClick={recorder.press}
                />
                <Timecode size="lg">
                    {recorder.status === 'countdown'
                        ? `${recorder.left}…`
                        : clockText(recorder.seconds)}
                </Timecode>
                <LevelMeter
                    levels={recorder.levels.map((value) => Math.max(3, Math.round(value * 24)))}
                />
            </RecorderControls>
        </>
    );
}

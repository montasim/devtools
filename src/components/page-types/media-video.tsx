import { Video01Icon } from '@hugeicons/core-free-icons';

import { MediaResultStatus } from '@/components/page-types/media-result-status';
import { MEDIA_DOWNLOADS, MEDIA_TOOLS } from '@/components/page-types/media-tools';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { VideoPreview } from '@/components/page-types/video-preview';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { SettingControl } from '@/components/ui/tool-settings';
import { InspectorSection, KeyValue } from '@/components/ui/workspace';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { videoResult } from '@/lib/media-edit';
import { ownFields, settingsFor } from '@/lib/tool-settings';

const TRIM = 'media-workflow-video-trim';
const METADATA = 'media-workflow-video-metadata';

export function MediaVideoPage({ title = 'Trim video', tasks, state }: PageTypeProps) {
    const identity = useToolIdentity();
    const id = identity?.id ?? TRIM;
    const example = !identity || !settingsFor(identity.id, identity.pageType);
    const fields = ownFields(id);
    const facts = MEDIA_TOOLS[id];
    const first = videoResult(id, Object.fromEntries(fields.map((field) => [field.key, field.i])));
    const formats = MEDIA_DOWNLOADS[id] ?? ['MP4', 'WebM'];
    const usable = fields.filter((field) => field.k !== 'file');
    const states: ToolStates = {
        drop: {
            icon: Video01Icon,
            title: 'Drop a video',
            detail: 'MP4, MOV, WebM. It stays on this device; nothing uploads.',
            action: 'Choose video',
        },
        work: {
            title: id === METADATA ? 'Reading the video' : `Making ${first.file}`,
            steps: [
                { label: 'Decode the clip', seconds: 2 },
                { label: 'Process the video', seconds: 8, total: 134, unit: 'time' },
                { label: `Write ${first.file}`, seconds: 2 },
            ],
        },
        error: {
            title: 'This video’s codec isn’t supported',
            detail: 'clip.mkv uses HEVC, which this browser can’t decode. Try Chrome or Edge, or convert it first.',
            action: 'Choose another',
        },
        warning: {
            title: 'Large file',
            detail: '212 MB. Preview is smooth; the work may take a few minutes and needs about 1 GB of free memory.',
        },
    };
    return (
        <ToolWorkspace
            history={[
                { label: 'Open interview.mp4', kind: 'open', minutesAgo: 30 },
                id === METADATA
                    ? { label: 'Read the metadata', kind: 'run', minutesAgo: 29 }
                    : { label: `Download ${first.file}`, kind: 'export', minutesAgo: 6 },
            ]}
            state={state}
            states={states}
            title={title}
            tasks={tasks ?? [{ label: title }]}
            file={{
                name: 'interview.mp4',
                detail: '2:14 · 1080p · 212 MB',
                icon: Video01Icon,
                onRemove: () => undefined,
            }}
            canUndo
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                items: formats.map((label) => ({ label })),
            }}
            fields={example ? fields : undefined}
            guide={{
                steps: [
                    'Drop a video; it stays on this device',
                    usable.length
                        ? `Set ${usable
                              .slice(0, 3)
                              .map((field) => field.l)
                              .join(', ')}; the preview and status follow`
                        : 'Read the details in the side panel',
                    id === METADATA
                        ? 'Download the details as JSON or text'
                        : `Download ${first.file}`,
                ],
            }}
            options={
                example ? (
                    <>
                        {fields
                            .filter((field) => field.key !== 'format')
                            .map((field) => (
                                <SettingControl key={field.key} field={field} place="strip" />
                            ))}
                    </>
                ) : undefined
            }
            main={(size) => <VideoPreview size={size} />}
            status={<MediaResultStatus kind="video" />}
            inspectorLabel={example ? 'Export' : (facts?.title ?? 'Details')}
            inspector={
                example ? (
                    <InspectorSection title="Export">
                        {fields
                            .filter((field) => field.key === 'format')
                            .map((field) => (
                                <SettingControl key={field.key} field={field} place="panel" />
                            ))}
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

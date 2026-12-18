import SETTINGS from '@/data/tool-settings.json';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { SOCIAL_POST_TOOLS } from '@/components/page-types/social-post-tools';
import { SocialPostView } from '@/components/page-types/social-post-view';
import { ToolWorkspace } from '@/components/shell/tool-workspace';
import { PaneRow, Placeholder } from '@/components/ui/code';
import { SettingControl } from '@/components/ui/tool-settings';
import { ResultEmpty } from '@/components/ui/result-empty';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { settingsFor, type SettingField } from '@/lib/tool-settings';

const THREAD_FIELDS: SettingField[] = SETTINGS['thread-splitter'].f;

export function SocialPostPage({ title = 'Thread splitter', tasks, state }: PageTypeProps) {
    const identity = useToolIdentity();
    const tool = SOCIAL_POST_TOOLS[identity?.id ?? ''] ?? SOCIAL_POST_TOOLS['thread-splitter'];
    const own = identity ? settingsFor(identity.id, identity.pageType) : undefined;
    if (!tool) return null;
    return (
        <ToolWorkspace
            history={tool.history}
            state={state}
            states={{
                ...tool.states,
                empty: (
                    <PaneRow>
                        <Placeholder>{tool.write}</Placeholder>
                        <ResultEmpty tone="canvas" title={tool.preview} hint={tool.write} />
                    </PaneRow>
                ),
            }}
            title={title}
            tasks={tasks ?? [{ label: title }]}
            fields={own ? undefined : THREAD_FIELDS}
            canUndo
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                items: [{ label: 'Text' }, { label: 'JSON' }],
            }}
            options={THREAD_FIELDS.map((field) => (
                <SettingControl key={field.key} field={field} place="strip" />
            ))}
            main={(size) => <SocialPostView part="main" size={size} tool={tool} />}
            status={<SocialPostView part="status" size="desktop" tool={tool} />}
        />
    );
}

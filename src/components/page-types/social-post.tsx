import { useState } from 'react';

import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { SOCIAL_POST_TOOLS } from '@/components/page-types/social-post-tools';
import { SocialPostView } from '@/components/page-types/social-post-view';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { StatusNote } from '@/components/ui/code';
import { BarSpacer } from '@/components/ui/workspace';
import { useShareLink } from '@/hooks/use-share-link';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { runMessage, useToolRun } from '@/hooks/use-tool-run';
import { downloadText } from '@/lib/download';
import { fileNameFor } from '@/lib/shown-result';
import type { Expiry } from '@/server/share-inputs';
import { useToolValuesStore, type ToolValue } from '@/stores/tool-values';
import { toolDefinition } from '@/tools/index';

const NO_VALUES: Record<string, ToolValue> = {};

const EXPIRIES: Record<string, Expiry> = {
    '1h': '1 hour',
    '1d': '1 day',
    '7d': '7 days',
    '30d': '30 days',
    never: 'Never',
};

export function SocialPostPage({ title, tasks, state }: PageTypeProps) {
    const identity = useToolIdentity();
    const id = identity?.id ?? 'thread-splitter';
    const setup = SOCIAL_POST_TOOLS[id] ?? SOCIAL_POST_TOOLS['thread-splitter'];
    const definition = toolDefinition(id);
    const saved = useToolValuesStore((store) => store.tools[id] ?? NO_VALUES);
    const remember = useToolValuesStore((store) => store.set);
    const [secrets, setSecrets] = useState<Record<string, ToolValue>>({});
    const [pasted, setPasted] = useState(false);
    const typed = typeof saved.text === 'string' ? saved.text : '';
    const run = useToolRun(definition, typed, saved);
    const name = title ?? setup?.input ?? id;
    const share = useShareLink(id, name);
    if (!setup) return null;
    const password = typeof secrets.password === 'string' ? secrets.password : '';
    const states: ToolStates = {
        work: { title: setup.work, steps: [{ label: setup.work, seconds: 0.3 }] },
        error: runMessage(run),
        warning: { title: 'Check the text', detail: 'Part of the text can’t be used.' },
    };
    const result = run.status === 'ready' && typeof run.result === 'string' ? run.result : '';
    const shownState =
        state && state !== 'ready'
            ? state
            : run.status === 'error'
              ? 'error'
              : run.status === 'work' && run.previous === undefined && typed
                ? 'work'
                : 'ready';
    return (
        <ToolWorkspace
            history={[
                { label: `Write the ${setup.input.toLowerCase()}`, kind: 'open', minutesAgo: 3 },
            ]}
            run={run}
            guide={setup.guide}
            secrets={secrets}
            onSecret={(key, value) => {
                share.forget();
                setSecrets((current) => ({ ...current, [key]: value }));
            }}
            state={shownState}
            states={states}
            title={name}
            tasks={tasks ?? [{ label: name }]}
            canUndo
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                items: (definition?.downloads ?? ['Text']).map((label) => ({
                    label,
                    onSelect: () =>
                        result ? downloadText(fileNameFor(name, 'txt'), `${result}\n`) : undefined,
                })),
            }}
            main={(size) => (
                <SocialPostView
                    setup={setup}
                    size={size}
                    typed={typed}
                    onChange={(text) => {
                        share.forget();
                        remember(id, 'text', text);
                    }}
                    pasted={pasted}
                    onPaste={() => setPasted(true)}
                    run={run}
                    share={share}
                    onCreate={() =>
                        void share.create({
                            title: String(run.options.title ?? ''),
                            content: typed,
                            options: run.options,
                            expiry: EXPIRIES[String(run.options.expiry)] ?? '1 day',
                            password,
                        })
                    }
                />
            )}
            status={
                <>
                    <StatusNote>
                        {typed.trim()
                            ? run.summary.join(' · ') || setup.hint
                            : 'Updates as you type'}
                    </StatusNote>
                    <BarSpacer />
                    <StatusNote>
                        {setup.kind === 'share'
                            ? 'The password is never saved or shared'
                            : 'Worked out on this device'}
                    </StatusNote>
                </>
            }
        />
    );
}

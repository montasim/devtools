import { StillPreviewContext } from '@/hooks/use-still-preview';
import { useLocation, useNavigate } from '@tanstack/react-router';
import { Suspense, useEffect, useState } from 'react';

import ErrorPage from '@/components/app-pages/error-page';

import { PAGE_TYPES } from '@/components/page-types/registry';
import { PendingPage } from '@/components/page-types/pending-page';
import { AppShell } from '@/components/shell/app-shell';
import type { ToolState } from '@/components/shell/tool-workspace';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { OptionsStrip, StripTitle } from '@/components/ui/workspace';
import { findTool } from '@/lib/catalog';
import { type LoadedAbout, ToolAboutSection } from '@/components/shell/tool-about-section';
import { ToolPageFill, ToolPageScroll } from '@/components/ui/about-section';
import { useShellStore } from '@/stores/shell';
import { ChatLinkContext } from '@/hooks/use-chat-link';
import { ToolIdentityContext } from '@/hooks/use-tool-identity';
import { AiChatList, AiDock } from '@/components/ui/ai-dock';
import { ChatLayout } from '@/components/ui/chat';
import AI_EXAMPLES from '@/data/ai-workspace.json';
import { t } from '@/lib/language';

const EXAMPLES: Record<string, { ask: string; steps: string[]; file?: string; bar?: string }> =
    AI_EXAMPLES;
const NO_LINK = { changes: 0, onBack: () => undefined, onSend: () => undefined };

const STATES: { value: ToolState; label: string }[] = [
    { value: 'ready', label: 'Ready' },
    { value: 'empty', label: 'Empty' },
    { value: 'work', label: 'Working' },
    { value: 'error', label: 'Error' },
    { value: 'warning', label: 'Warning' },
    { value: 'readonly', label: 'Read-only' },
];

export function ToolPreview({
    toolId,
    state,
    live,
    ai,
    about,
}: {
    toolId: string;
    state: ToolState;
    live?: boolean;
    ai?: boolean;
    about?: LoadedAbout;
}) {
    const navigate = useNavigate();
    const [chats, setChats] = useState(true);
    const { pathname } = useLocation();
    const hit = findTool(toolId);
    const visited = live ? hit?.tool.id : undefined;
    useEffect(() => {
        if (visited) useShellStore.getState().visitTool(visited);
    }, [visited]);
    if (!hit)
        return live ? (
            <ErrorPage state="ready" path={pathname} />
        ) : (
            <PendingPage title="Unknown tool" />
        );
    const PageType = PAGE_TYPES[hit.section.pageType] ?? PendingPage;
    const open = (id: string) =>
        void (live
            ? navigate({ to: '/tools/$toolId', params: { toolId: id } })
            : navigate({
                  to: '/design/tools/$toolId',
                  params: { toolId: id },
                  search: { state, src: ai ? 'ai' : undefined },
              }));
    const example = ai ? EXAMPLES[hit.section.pageType] : undefined;
    const tool = <PageType key={hit.tool.id} title={hit.tool.name} state={state} />;
    const page =
        live && !example && about ? (
            <ToolPageScroll>
                <ToolPageFill>{tool}</ToolPageFill>
                <Suspense fallback={null}>
                    <ToolAboutSection hit={hit} about={about} />
                </Suspense>
            </ToolPageScroll>
        ) : (
            tool
        );
    return (
        <AppShell
            rail={Boolean(example)}
            groupId={hit.group.id}
            toolId={hit.tool.id}
            toolName={hit.tool.name}
            onTool={open}
        >
            {(size) => (
                <>
                    {live ? null : (
                        <OptionsStrip>
                            <StripTitle>{t('Design state')}</StripTitle>
                            <ToggleGroup
                                type="single"
                                value={state}
                                aria-label={t('Design state')}
                                onValueChange={(value) => {
                                    if (value)
                                        void navigate({
                                            to: '/design/tools/$toolId',
                                            params: { toolId },
                                            search: {
                                                state: value as ToolState,
                                                src: ai ? 'ai' : undefined,
                                            },
                                        });
                                }}
                            >
                                {STATES.map((item) => (
                                    <ToggleGroupItem key={item.value} value={item.value}>
                                        {t(item.label)}
                                    </ToggleGroupItem>
                                ))}
                            </ToggleGroup>
                            <ToggleGroup
                                type="single"
                                value={ai ? 'ai' : 'tool'}
                                aria-label={t('Opened from')}
                                onValueChange={(value) => {
                                    if (value)
                                        void navigate({
                                            to: '/design/tools/$toolId',
                                            params: { toolId },
                                            search: {
                                                state,
                                                src: value === 'ai' ? 'ai' : undefined,
                                            },
                                        });
                                }}
                            >
                                <ToggleGroupItem value="tool">{t('Tool page')}</ToggleGroupItem>
                                <ToggleGroupItem value="ai">{t('AI workspace')}</ToggleGroupItem>
                            </ToggleGroup>
                        </OptionsStrip>
                    )}
                    <ToolIdentityContext.Provider
                        value={{ id: hit.tool.id, pageType: hit.section.pageType }}
                    >
                        <StillPreviewContext.Provider value={!live}>
                            {example ? (
                                <ChatLayout kind="split">
                                    {size === 'desktop' ? (
                                        <>
                                            {chats ? (
                                                <AiChatList
                                                    current={example.ask}
                                                    onHide={() => setChats(false)}
                                                />
                                            ) : null}
                                            <AiDock
                                                ask={example.ask}
                                                steps={example.steps}
                                                tool={hit.tool.name}
                                                file={example.file}
                                                onChats={chats ? undefined : () => setChats(true)}
                                            />
                                        </>
                                    ) : null}
                                    <ChatLayout kind="main">
                                        <ChatLinkContext.Provider
                                            value={{
                                                ...NO_LINK,
                                                changes: example.steps.length,
                                                bar: example.bar,
                                            }}
                                        >
                                            {page}
                                        </ChatLinkContext.Provider>
                                    </ChatLayout>
                                </ChatLayout>
                            ) : (
                                page
                            )}
                        </StillPreviewContext.Provider>
                    </ToolIdentityContext.Provider>
                </>
            )}
        </AppShell>
    );
}

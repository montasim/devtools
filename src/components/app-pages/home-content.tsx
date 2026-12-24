import { HomeExploreSection } from '@/components/app-pages/home-explore-section';
import { HomeFaqSection } from '@/components/app-pages/home-faq-section';
import { HomeFooterSection } from '@/components/app-pages/home-footer-section';
import { HomeHeroSection } from '@/components/app-pages/home-hero-section';
import { HomeLoading } from '@/components/app-pages/home-loading';
import { HomeMostUsedSection } from '@/components/app-pages/home-most-used-section';
import { HomeQuickSection } from '@/components/app-pages/home-quick-section';
import { HomeRecentSection } from '@/components/app-pages/home-recent-section';
import { HomeShowcaseSection } from '@/components/app-pages/home-showcase-section';
import { HomeTasksSection } from '@/components/app-pages/home-tasks-section';
import { HomeToolkitSection } from '@/components/app-pages/home-toolkit-section';
import { HomeNews } from '@/components/app-pages/home-news';
import { largeScreenFor } from '@/components/app-pages/home-data';
import { DropOverlay } from '@/components/ui/drop-overlay';
import { HomeColumn, LauncherBody } from '@/components/ui/launcher';
import { usePagePaste } from '@/hooks/use-page-paste';
import { useEarlyTyping } from '@/hooks/use-early-typing';
import { useFileDrop } from '@/hooks/use-file-drop';
import { useNavigate } from '@tanstack/react-router';
import { useCallback, useRef, useState } from 'react';
import { readSetting } from '@/stores/settings';
import { useChosenFiles } from '@/stores/chosen-files';
import { useWorkspaceSize, type WorkspaceSize } from '@/hooks/use-workspace-size';

export function HomeContent({ state, size }: { state: string; size: WorkspaceSize }) {
    const [query, setQuery] = useState('');
    useEarlyTyping(setQuery);
    const [held, setHeld] = useState<File | null>(null);
    const input = useRef<HTMLInputElement>(null);
    const navigate = useNavigate();
    const dropFile = useCallback(
        (file: File) => {
            if (
                readSetting<string>('General: A file dropped on Home', 'Suggest a tool') ===
                'AI workspace'
            ) {
                useChosenFiles.getState().hand('ai', [file]);
                void navigate({ to: '/ai' });
                return;
            }
            setHeld(file);
            setQuery('');
            input.current?.focus();
        },
        [navigate],
    );
    const dragging = useFileDrop(dropFile);
    usePagePaste(dropFile);
    const open = (toolId: string) => void navigate({ to: '/tools/$toolId', params: { toolId } });
    const [ref, screen] = useWorkspaceSize<HTMLDivElement>(largeScreenFor);
    const first = state === 'empty';
    const phone = size === 'phone';
    const large = size === 'desktop' && screen === 'desktop';
    return (
        <LauncherBody scrollable ref={ref}>
            {state === 'load' ? (
                <HomeLoading phone={phone} large={large} />
            ) : (
                <HomeColumn large={large}>
                    <HomeNews />
                    <HomeHeroSection
                        phone={phone}
                        query={query}
                        onQuery={setQuery}
                        inputRef={input}
                        onFile={dropFile}
                        held={held}
                        onClear={() => {
                            setHeld(null);
                            input.current?.focus();
                        }}
                    />
                    <HomeQuickSection phone={phone} large={large} onTool={open} />
                    <HomeRecentSection phone={phone} large={large} first={first} />
                    <HomeToolkitSection size={size} large={large} first={first} />
                    <HomeMostUsedSection phone={phone} onTool={open} />
                    <HomeTasksSection onTool={open} />
                    <HomeExploreSection phone={phone} large={large} />
                    <HomeShowcaseSection phone={phone} large={large} onTool={open} />
                    <HomeFaqSection />
                </HomeColumn>
            )}
            <HomeFooterSection />
            <DropOverlay active={dragging} />
        </LauncherBody>
    );
}

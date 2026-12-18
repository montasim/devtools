import { HomeExploreSection } from '@/components/app-pages/home-explore-section';
import { HomeHeroSection } from '@/components/app-pages/home-hero-section';
import { HomeLoading } from '@/components/app-pages/home-loading';
import { HomeRecentSection } from '@/components/app-pages/home-recent-section';
import { HomeToolkitSection } from '@/components/app-pages/home-toolkit-section';
import { HomeNews } from '@/components/app-pages/home-news';
import { largeScreenFor } from '@/components/app-pages/home-data';
import { DropOverlay } from '@/components/ui/drop-overlay';
import { HomeColumn, LauncherBody } from '@/components/ui/launcher';
import { useFileDrop } from '@/hooks/use-file-drop';
import { useNavigate } from '@tanstack/react-router';
import { useCallback, useRef, useState } from 'react';
import { readSetting } from '@/stores/settings';
import { useChosenFiles } from '@/stores/chosen-files';
import { useWorkspaceSize, type WorkspaceSize } from '@/hooks/use-workspace-size';

export function HomeContent({ state, size }: { state: string; size: WorkspaceSize }) {
    const [query, setQuery] = useState('');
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
                        first={first}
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
                    <HomeRecentSection phone={phone} large={large} first={first} />
                    <HomeToolkitSection size={size} large={large} first={first} />
                    <HomeExploreSection phone={phone} large={large} />
                </HomeColumn>
            )}
            <DropOverlay active={dragging} />
        </LauncherBody>
    );
}

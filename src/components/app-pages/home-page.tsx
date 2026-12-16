import { HomeContent } from '@/components/app-pages/home-content';
import { AppShell } from '@/components/shell/app-shell';

export default function HomePage({ state }: { state: string }) {
    return (
        <AppShell toolName="Home" page="">
            {(size, openSearch) => <HomeContent state={state} size={size} onSearch={openSearch} />}
        </AppShell>
    );
}

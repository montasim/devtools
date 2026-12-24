import { LIVE_TEXT_PAGES, LiveTextPage } from '@/components/page-types/live-text-page';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { RegexPage } from '@/components/page-types/regex-page';
import { useToolIdentity } from '@/hooks/use-tool-identity';

export function DevPlaygroundPage(props: PageTypeProps) {
    const id = useToolIdentity()?.id ?? 'regex-tester';
    const liveText = LIVE_TEXT_PAGES[id];
    if (liveText) return <LiveTextPage setup={liveText} {...props} />;
    return <RegexPage id={id} {...props} />;
}

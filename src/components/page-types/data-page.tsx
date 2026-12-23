import { HarPage } from '@/components/page-types/har-page';
import { LIVE_TEXT_PAGES, LiveTextPage } from '@/components/page-types/live-text-page';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { useToolIdentity } from '@/hooks/use-tool-identity';

export function DataPage(props: PageTypeProps) {
    const id = useToolIdentity()?.id ?? 'json-viewer';
    const setup = LIVE_TEXT_PAGES[id];
    return setup ? <LiveTextPage key={id} setup={setup} {...props} /> : <HarPage {...props} />;
}

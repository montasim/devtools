import { HarPage } from '@/components/page-types/har-page';
import { LIVE_TEXT_PAGES, LiveTextPage } from '@/components/page-types/live-text-page';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { ParquetPageView } from '@/components/page-types/parquet-page';
import { useToolIdentity } from '@/hooks/use-tool-identity';

export function DataPage(props: PageTypeProps) {
    const id = useToolIdentity()?.id ?? 'json-viewer';
    if (id === 'parquet-viewer') return <ParquetPageView {...props} />;
    const setup = LIVE_TEXT_PAGES[id];
    return setup ? <LiveTextPage key={id} setup={setup} {...props} /> : <HarPage {...props} />;
}

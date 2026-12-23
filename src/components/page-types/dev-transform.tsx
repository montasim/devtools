import { ImageToolPage } from '@/components/page-types/image-tool-page';
import { LIVE_TEXT_PAGES, LiveTextPage } from '@/components/page-types/live-text-page';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { useToolIdentity } from '@/hooks/use-tool-identity';

export function DevTransformPage({ title = 'Converter', ...props }: PageTypeProps) {
    const id = useToolIdentity()?.id ?? 'json-minifier';
    const setup = LIVE_TEXT_PAGES[id];
    return setup ? (
        <LiveTextPage key={id} setup={setup} title={title} {...props} />
    ) : (
        <ImageToolPage key={id} id={id} title={title} {...props} />
    );
}

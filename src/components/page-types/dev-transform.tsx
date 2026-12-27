import { DockerCheckPage } from '@/components/page-types/docker-check-page';
import { ImageToolPage } from '@/components/page-types/image-tool-page';
import { KubernetesCheckPage } from '@/components/page-types/kubernetes-check-page';
import { LIVE_TEXT_PAGES, LiveTextPage } from '@/components/page-types/live-text-page';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { SchemaComparePage } from '@/components/page-types/schema-compare-page';
import { useToolIdentity } from '@/hooks/use-tool-identity';

export function DevTransformPage({ title = 'Converter', ...props }: PageTypeProps) {
    const id = useToolIdentity()?.id ?? 'json-minifier';
    const setup = LIVE_TEXT_PAGES[id];
    if (id === 'docker-checker') return <DockerCheckPage title={title} {...props} />;
    if (id === 'kubernetes-checker') return <KubernetesCheckPage title={title} {...props} />;
    if (id === 'schema-compare') return <SchemaComparePage title={title} {...props} />;
    return setup ? (
        <LiveTextPage key={id} setup={setup} title={title} {...props} />
    ) : (
        <ImageToolPage key={id} id={id} title={title} {...props} />
    );
}

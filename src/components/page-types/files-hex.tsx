import { FILES_TOOL_SETUPS } from '@/components/page-types/files-tool-setups';
import { FilesToolPage } from '@/components/page-types/files-tool-page';
import { HexViewerPage } from '@/components/page-types/hex-viewer-page';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { useToolIdentity } from '@/hooks/use-tool-identity';

export function FilesHexPage(props: PageTypeProps) {
    const id = useToolIdentity()?.id ?? 'hex-viewer';
    const setup = FILES_TOOL_SETUPS[id];
    if (id === 'hex-viewer' || !setup) return <HexViewerPage {...props} />;
    return <FilesToolPage key={id} id={id} setup={setup} {...props} />;
}

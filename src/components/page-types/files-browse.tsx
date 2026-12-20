import { FILES_TOOL_SETUPS } from '@/components/page-types/files-tool-setups';
import { FilesToolPage } from '@/components/page-types/files-tool-page';
import { MailReaderPage } from '@/components/page-types/mail-reader-page';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { ZipExtractorPage } from '@/components/page-types/zip-extractor-page';
import { useToolIdentity } from '@/hooks/use-tool-identity';

export function FilesBrowsePage(props: PageTypeProps) {
    const id = useToolIdentity()?.id ?? 'zip-extractor';
    if (id === 'email-reader') return <MailReaderPage {...props} />;
    const setup = FILES_TOOL_SETUPS[id];
    if (id === 'zip-extractor' || !setup) return <ZipExtractorPage {...props} />;
    return <FilesToolPage key={id} id={id} setup={setup} {...props} />;
}

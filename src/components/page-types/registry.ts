import { DataPage } from '@/components/page-types/data-page';
import { DesignCheckerPage } from '@/components/page-types/design-checker';
import { DesignDiagramPage } from '@/components/page-types/design-diagram';
import { DesignGeneratorPage } from '@/components/page-types/design-generator';
import { BizPage } from '@/components/page-types/biz-page';
import { DevBuildPage } from '@/components/page-types/dev-build';
import { DevCodePage } from '@/components/page-types/dev-code';
import { DevNetworkPage } from '@/components/page-types/dev-network';
import { DevPlaygroundPage } from '@/components/page-types/dev-playground';
import { DevReferencePage } from '@/components/page-types/dev-reference';
import { DevTransformPage } from '@/components/page-types/dev-transform';
import { SocialDesignPage } from '@/components/page-types/social-design';
import { SocialPostPage } from '@/components/page-types/social-post';
import { TextComparePage } from '@/components/page-types/text-compare';
import { TextDocPage } from '@/components/page-types/text-doc-page';
import { TextTransformPage } from '@/components/page-types/text-transform';
import { UtilCalculatorPage } from '@/components/page-types/util-calculator';
import { UtilTimerPage } from '@/components/page-types/util-timer';
import { FilesBrowsePage } from '@/components/page-types/files-browse';
import { FilesHexPage } from '@/components/page-types/files-hex';
import { SecGeneratorPage } from '@/components/page-types/sec-generator';
import { MediaRecordPage } from '@/components/page-types/media-record';
import { MediaToolPage } from '@/components/page-types/media-tool-page';
import type { PageTypeComponent } from '@/components/page-types/page-type-props';
import { PdfPagesPage } from '@/components/page-types/pdf-pages-page';
import { ImagePage } from '@/components/page-types/image-page';

export const PAGE_TYPES: Partial<Record<string, PageTypeComponent>> = {
    'img-edit': ImagePage,
    'img-batch': ImagePage,
    'pdf-read': PdfPagesPage,
    'pdf-org': PdfPagesPage,
    'media-video': MediaToolPage,
    'media-audio': MediaToolPage,
    'media-rec': MediaRecordPage,
    'dev-xform': DevTransformPage,
    'dev-play': DevPlaygroundPage,
    'dev-ref': DevReferencePage,
    'dev-net': DevNetworkPage,
    'dev-build': DevBuildPage,
    'dev-code': DevCodePage,
    'biz-doc': BizPage,
    'data-table': DataPage,
    'data-json': DataPage,
    'text-xform': TextTransformPage,
    'text-doc': TextDocPage,
    'text-diff': TextComparePage,
    'design-gen': DesignGeneratorPage,
    'design-check': DesignCheckerPage,
    'design-diagram': DesignDiagramPage,
    'social-design': SocialDesignPage,
    'social-post': SocialPostPage,
    'util-calc': UtilCalculatorPage,
    'util-timer': UtilTimerPage,
    'files-browse': FilesBrowsePage,
    'files-hex': FilesHexPage,
    'sec-gen': SecGeneratorPage,
};

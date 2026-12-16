import { BatchPage } from '@/components/page-types/batch';
import { DataJsonPage } from '@/components/page-types/data-json-page';
import { DataTablePage } from '@/components/page-types/data-grid-page';
import { DesignCheckerPage } from '@/components/page-types/design-checker';
import { DesignDiagramPage } from '@/components/page-types/design-diagram';
import { DesignGeneratorPage } from '@/components/page-types/design-generator';
import { BizDocumentPage } from '@/components/page-types/biz-document';
import { DevBuildPage } from '@/components/page-types/dev-build';
import { DevCodePage } from '@/components/page-types/dev-code';
import { DevNetworkPage } from '@/components/page-types/dev-network';
import { DevPlaygroundPage } from '@/components/page-types/dev-playground';
import { DevReferencePage } from '@/components/page-types/dev-reference';
import { DevTransformPage } from '@/components/page-types/dev-transform';
import { SocialDesignPage } from '@/components/page-types/social-design';
import { SocialPostPage } from '@/components/page-types/social-post';
import { TextComparePage } from '@/components/page-types/text-compare';
import { TextDocumentPage } from '@/components/page-types/text-document';
import { TextTransformPage } from '@/components/page-types/text-transform';
import { UtilCalculatorPage } from '@/components/page-types/util-calculator';
import { UtilTimerPage } from '@/components/page-types/util-timer';
import { FilesBrowsePage } from '@/components/page-types/files-browse';
import { FilesHexPage } from '@/components/page-types/files-hex';
import { SecGeneratorPage } from '@/components/page-types/sec-generator';
import { MediaAudioPage } from '@/components/page-types/media-audio';
import { MediaRecordPage } from '@/components/page-types/media-record';
import { MediaVideoPage } from '@/components/page-types/media-video';
import type { PageTypeComponent } from '@/components/page-types/page-type-props';
import { PdfOrganisePage } from '@/components/page-types/pdf-organise';
import { PdfReadPage } from '@/components/page-types/pdf-read';
import { PhotoEditorPage } from '@/components/page-types/photo-editor';

export const PAGE_TYPES: Partial<Record<string, PageTypeComponent>> = {
    'img-edit': PhotoEditorPage,
    'img-batch': BatchPage,
    'pdf-read': PdfReadPage,
    'pdf-org': PdfOrganisePage,
    'media-video': MediaVideoPage,
    'media-audio': MediaAudioPage,
    'media-rec': MediaRecordPage,
    'dev-xform': DevTransformPage,
    'dev-play': DevPlaygroundPage,
    'dev-ref': DevReferencePage,
    'dev-net': DevNetworkPage,
    'dev-build': DevBuildPage,
    'dev-code': DevCodePage,
    'biz-doc': BizDocumentPage,
    'data-table': DataTablePage,
    'data-json': DataJsonPage,
    'text-xform': TextTransformPage,
    'text-doc': TextDocumentPage,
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

import { lazy, Suspense, useState } from 'react';

import type { PageTypeComponent, PageTypeProps } from '@/components/page-types/page-type-props';
import { OpeningPage } from '@/components/page-types/opening-page';
import { findTool } from '@/lib/catalog';

type LoadedPage = PageTypeComponent & { load: () => Promise<PageTypeComponent> };

function pageOf(fetchPage: () => Promise<PageTypeComponent>): LoadedPage {
    let ready: PageTypeComponent | undefined;
    const load = async () => (ready ??= await fetchPage());
    const Later = lazy(async () => ({ default: await load() }));
    function PageType(props: PageTypeProps) {
        const [{ Page }] = useState(() => ({ Page: ready ?? Later }));
        if (Page !== Later) return <Page {...props} />;
        return (
            <Suspense fallback={<OpeningPage title={props.title ?? ''} />}>
                <Page {...props} />
            </Suspense>
        );
    }
    return Object.assign(PageType, { load });
}

const ImagePage = pageOf(() =>
    import('@/components/page-types/image-page').then((page) => page.ImagePage),
);
const PdfPagesPage = pageOf(() =>
    import('@/components/page-types/pdf-pages-page').then((page) => page.PdfPagesPage),
);
const MediaToolPage = pageOf(() =>
    import('@/components/page-types/media-tool-page').then((page) => page.MediaToolPage),
);
const MediaRecordPage = pageOf(() =>
    import('@/components/page-types/media-record').then((page) => page.MediaRecordPage),
);
const DevTransformPage = pageOf(() =>
    import('@/components/page-types/dev-transform').then((page) => page.DevTransformPage),
);
const DevPlaygroundPage = pageOf(() =>
    import('@/components/page-types/dev-playground').then((page) => page.DevPlaygroundPage),
);
const DevReferencePage = pageOf(() =>
    import('@/components/page-types/dev-reference').then((page) => page.DevReferencePage),
);
const DevNetworkPage = pageOf(() =>
    import('@/components/page-types/dev-network').then((page) => page.DevNetworkPage),
);
const DevBuildPage = pageOf(() =>
    import('@/components/page-types/dev-build').then((page) => page.DevBuildPage),
);
const DevCodePage = pageOf(() =>
    import('@/components/page-types/dev-code').then((page) => page.DevCodePage),
);
const BizPage = pageOf(() =>
    import('@/components/page-types/biz-page').then((page) => page.BizPage),
);
const DataPage = pageOf(() =>
    import('@/components/page-types/data-page').then((page) => page.DataPage),
);
const TextTransformPage = pageOf(() =>
    import('@/components/page-types/text-transform').then((page) => page.TextTransformPage),
);
const TextDocPage = pageOf(() =>
    import('@/components/page-types/text-doc-page').then((page) => page.TextDocPage),
);
const TextComparePage = pageOf(() =>
    import('@/components/page-types/text-compare').then((page) => page.TextComparePage),
);
const DesignGeneratorPage = pageOf(() =>
    import('@/components/page-types/design-generator').then((page) => page.DesignGeneratorPage),
);
const DesignCheckerPage = pageOf(() =>
    import('@/components/page-types/design-checker').then((page) => page.DesignCheckerPage),
);
const DesignDiagramPage = pageOf(() =>
    import('@/components/page-types/design-diagram').then((page) => page.DesignDiagramPage),
);
const SocialDesignPage = pageOf(() =>
    import('@/components/page-types/social-design').then((page) => page.SocialDesignPage),
);
const SocialPostPage = pageOf(() =>
    import('@/components/page-types/social-post').then((page) => page.SocialPostPage),
);
const UtilCalculatorPage = pageOf(() =>
    import('@/components/page-types/util-calculator').then((page) => page.UtilCalculatorPage),
);
const UtilTimerPage = pageOf(() =>
    import('@/components/page-types/util-timer').then((page) => page.UtilTimerPage),
);
const FilesBrowsePage = pageOf(() =>
    import('@/components/page-types/files-browse').then((page) => page.FilesBrowsePage),
);
const FilesHexPage = pageOf(() =>
    import('@/components/page-types/files-hex').then((page) => page.FilesHexPage),
);
const SecGeneratorPage = pageOf(() =>
    import('@/components/page-types/sec-generator').then((page) => page.SecGeneratorPage),
);

export const PAGE_TYPES: Partial<Record<string, LoadedPage>> = {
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

export async function loadPageFor(toolId: string) {
    await PAGE_TYPES[findTool(toolId)?.section.pageType ?? '']?.load();
}

export async function loadPagesNear(toolId: string) {
    const types = new Set(findTool(toolId)?.group.sections.map((section) => section.pageType));
    for (const type of types) await PAGE_TYPES[type]?.load().catch(() => undefined);
}

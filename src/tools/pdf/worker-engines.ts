import { compressPdf } from '@/tools/pdf/compress';
import {
    colorSpaces,
    fontInspector,
    pageCounter,
    pageSizes,
    sizeAnalyzer,
    structureInspector,
    versionChecker,
} from '@/tools/pdf/inspect';
import { PDF_WORKER_IDS } from '@/tools/pdf/jobs';
import { blankForm, changePages, formFields } from '@/tools/pdf/marks';
import {
    addMargins,
    arrangePages,
    booklet,
    cropPages,
    deletePages,
    duplicatePages,
    extractPages,
    interleave,
    nUp,
    oddOrEven,
    resizePages,
    reversePages,
    rotatePages,
    splitPdf,
    type PdfEngine,
} from '@/tools/pdf/pages';
import {
    changePassword,
    flattenPdfForm,
    openLocked,
    protectPdf,
    readMetadata,
    removeMetadata,
    restrictPdf,
    unlockPdf,
} from '@/tools/pdf/privacy';
import { textLines } from '@/tools/pdf/retype';
import { addDate, addWatermark, batesNumbers, headerFooter, pageNumbers } from '@/tools/pdf/stamps';
import { removeWatermark } from '@/tools/pdf/watermark-removal';

export const PDF_ENGINES: Record<string, PdfEngine | undefined> = {
    'open-locked': openLocked,
    'form-fields': formFields,
    'text-lines': textLines,
    'blank-form': blankForm,
    'edit-pdf-text': changePages,
    'pdf-editor': changePages,
    'pdf-studio': changePages,
    'pdf-annotator': changePages,
    'sign-pdf': changePages,
    'redact-pdf': changePages,
    'pdf-metadata-viewer': readMetadata,
    'remove-pdf-metadata': removeMetadata,
    'pdf-size-analyzer': sizeAnalyzer,
    'add-watermark': addWatermark,
    'remove-pdf-watermark': removeWatermark,
    'add-page-numbers': pageNumbers,
    'pdf-header-and-footer': headerFooter,
    'add-date-to-pdf': addDate,
    'bates-numbering': batesNumbers,
    'flatten-pdf-form': flattenPdfForm,
    'pdf-structure-inspector': structureInspector,
    'pdf-page-counter': pageCounter,
    'pdf-page-size': pageSizes,
    'pdf-version-checker': versionChecker,
    'pdf-font-inspector': fontInspector,
    'pdf-color-space-inspector': colorSpaces,
    'unlock-pdf': unlockPdf,
    'protect-pdf': protectPdf,
    'change-pdf-password': changePassword,
    'restrict-pdf-permissions': restrictPdf,
    'crop-pdf': cropPages,
    'compress-pdf': compressPdf,
    'merge-pdf': arrangePages,
    'split-pdf': splitPdf,
    'extract-pages': extractPages,
    'delete-pages': deletePages,
    'rotate-pdf-pages': rotatePages,
    'reorder-pdf-pages': arrangePages,
    'duplicate-pages': duplicatePages,
    'reverse-pages': reversePages,
    'remove-pages-by-range': deletePages,
    'extract-odd-or-even-pages': oddOrEven,
    'n-up-pdf': nUp,
    'pdf-booklet-maker': booklet,
    'resize-pdf-pages': resizePages,
    'add-margins-to-pdf': addMargins,
    'merge-front-and-back-scans': interleave,
};

console.assert(
    PDF_WORKER_IDS.every((id) => PDF_ENGINES[id]) &&
        Object.keys(PDF_ENGINES).length === PDF_WORKER_IDS.length,
    'every PDF job has an engine',
);

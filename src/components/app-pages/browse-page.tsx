import { ArrowRight02Icon, Clock01Icon, Search01Icon, StarIcon } from '@hugeicons/core-free-icons';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';

import ErrorPage from '@/components/app-pages/error-page';
import { GROUP_HUES } from '@/components/app-pages/home-data';
import { SocialBrowse } from '@/components/app-pages/social-browse';
import { AppShell } from '@/components/shell/app-shell';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    CategoryLinks,
    ControlBar,
    FilterBox,
    FilterChip,
    GroupGlyph,
    GroupHeader,
    LauncherBody,
    NoMatch,
    StarterCard,
    ToolCard,
    ToolList,
    ToolSection,
} from '@/components/ui/launcher';
import { ToolArt } from '@/components/ui/tool-art';
import { useFavourites } from '@/hooks/use-favourites';
import {
    byName,
    type CatalogGroup,
    type CatalogTool,
    type ToolHit,
    AI_COLLECTION,
    AI_ID,
    browseSections,
    GROUPS,
    collectionOf,
    findTool,
    groupIcon,
    isAiTool,
    relatedTools,
    toolCount,
    toolDescription,
} from '@/lib/catalog';
import { toolArt } from '@/lib/tool-art';
import { useShellStore } from '@/stores/shell';

const LOCAL_GROUPS = new Set(['images', 'pdf', 'media', 'files']);
type BusinessSort = 'recommended' | 'popular' | 'recent' | 'az';
type DesignSort = 'recommended' | 'popular' | 'recent' | 'az';
type DesignFilter = 'all' | 'svg' | 'image' | 'font' | 'text';
type MediaSort = 'recommended' | 'popular' | 'recent' | 'az';
type MediaFilter = 'all' | 'video' | 'audio' | 'image';
type ImagesSort = 'recommended' | 'popular' | 'recent' | 'az';
type ImagesFilter = 'all' | 'image' | 'svg' | 'pdf';
type PdfSort = 'recommended' | 'popular' | 'recent' | 'az';
type PdfFilter = 'all' | 'pdf' | 'image' | 'text' | 'markdown' | 'html';
const BUSINESS_RECOMMENDED_IDS = [
    'invoice-generator',
    'receipt-generator',
    'quote-generator',
    'simple-bill-generator',
    'expense-report',
    'packing-slip',
    'profit-margin-calculator',
    'markup-calculator',
    'break-even-calculator',
    'revenue-calculator',
    'commission-calculator',
    'salary-converter',
    'roi-calculator',
    'roas-calculator',
    'conversion-rate-calculator',
    'ctr-calculator',
    'cpm-calculator',
    'cpc-calculator',
    'timesheet-to-invoice',
    'purchase-order-generator',
    'proforma-invoice',
    'credit-note',
    'freelance-rate-calculator',
    'signature-extractor',
    'utm-link-builder',
    'simple-interest',
    'sales-tax-calculator',
    'mortgage-calculator',
    'qr-code-generator',
    'barcode-generator',
    'amount-in-words',
] as const;
const DESIGN_RECOMMENDED_IDS = [
    'color-picker',
    'palette-generator',
    'gradient-generator',
    'shadow-generator',
    'border-radius',
    'contrast-checker',
    'type-scale',
    'font-pairing',
    'font-preview',
    'svg-viewer',
    'svg-optimizer',
    'svg-to-png',
    'svg-inspector',
    'spacing-calculator',
    'text-shadow-generator',
    'glassmorphism-generator',
    'neumorphism-generator',
    'neo-brutalism-generator',
    'css-button-generator',
    'css-blob-generator',
    'css-noise-generator',
    'css-clamp-generator',
    'responsive-font-calculator',
    'color-blindness-simulator',
    'background-generator',
    'mesh-gradient-generator',
    'pattern-generator',
    'noise-texture-generator',
    'css-pattern-generator',
    'px-to-rem',
    '8px-grid-calculator',
    'golden-ratio-calculator',
    'image-color-extractor',
    'favicon-generator',
    'letter-emoji-favicon',
    'sprite-sheet-generator',
    'placeholder-image',
    'css-formatter',
    'html-css-js-playground',
    'code-to-image',
    'lorem-ipsum',
    'aspect-ratio-calculator',
    'dpi-and-print-size',
    'bangla-fonts',
    'mermaid-renderer',
] as const;
const DESIGN_FILTER_IDS: Record<Exclude<DesignFilter, 'all'>, readonly string[]> = {
    svg: ['svg-viewer', 'svg-optimizer', 'svg-to-png', 'svg-inspector', 'favicon-generator'],
    image: [
        'color-blindness-simulator',
        'image-color-extractor',
        'favicon-generator',
        'sprite-sheet-generator',
        'placeholder-image',
    ],
    font: ['font-preview'],
    text: ['code-to-image'],
};
const MEDIA_RECOMMENDED_IDS = [
    'audio-inspector',
    'waveform-viewer',
    'audio-trimmer',
    'video-metadata',
    'video-frame-extractor',
    'video-thumbnails',
    'video-to-gif',
    'gif-frame-extractor',
    'audio-spectrogram',
    'extract-audio-from-video',
    'change-audio-volume',
    'audio-fade',
    'trim-video',
    'crop-video',
    'compress-video',
    'resize-video',
    'remove-audio-from-video',
    'screen-recorder',
    'webcam-recorder',
    'voice-recorder',
    'webcam-photo',
    'change-audio-speed',
    'change-tempo',
    'pitch-shifter',
    'reverse-audio',
    'normalize-audio',
    'remove-silence',
    'stereo-to-mono',
    'audio-to-wav-converter',
    'audio-joiner',
    'tone-generator',
    'white-noise-generator',
    'frequency-sweep',
    'binaural-beats',
    'dtmf-tone-generator',
    'metronome',
    'rotate-video',
    'change-video-speed',
    'video-converter',
    'gif-maker',
    'video-metadata-cleaner',
    'speech-to-text',
] as const;
const MEDIA_FILTER_IDS: Record<Exclude<MediaFilter, 'all'>, readonly string[]> = {
    video: [
        'video-metadata',
        'video-frame-extractor',
        'video-thumbnails',
        'video-to-gif',
        'extract-audio-from-video',
        'trim-video',
        'crop-video',
        'compress-video',
        'resize-video',
        'remove-audio-from-video',
        'change-audio-speed',
        'change-tempo',
        'pitch-shifter',
        'reverse-audio',
        'normalize-audio',
        'remove-silence',
        'stereo-to-mono',
        'audio-to-wav-converter',
        'rotate-video',
        'change-video-speed',
        'video-converter',
    ],
    audio: [
        'audio-inspector',
        'waveform-viewer',
        'audio-trimmer',
        'audio-spectrogram',
        'change-audio-volume',
        'audio-fade',
        'change-audio-speed',
        'change-tempo',
        'pitch-shifter',
        'reverse-audio',
        'normalize-audio',
        'remove-silence',
        'stereo-to-mono',
        'audio-to-wav-converter',
        'audio-joiner',
    ],
    image: ['gif-frame-extractor', 'gif-maker', 'webcam-photo'],
};
const IMAGES_RECOMMENDED_IDS = [
    'photo-editor',
    'screenshot-studio',
    'image-compressor',
    'image-converter',
    'images-to-pdf',
    'image-resizer',
    'pdf-to-images',
    'exif-remover',
    'image-cropper',
    'image-rotator',
    'exif-viewer',
    'image-optimizer',
    'batch-resize',
    'batch-converter',
    'batch-compressor',
    'blur-and-redact',
    'pixelate-area',
    'image-splitter',
    'image-combiner',
    'contact-sheet',
    'image-color-extractor',
    'image-dimensions',
    'image-compare',
    'image-watermark',
    'remove-solid-background',
    'remove-white-background',
    'signature-extractor',
    'green-screen-remover',
    'image-filters',
    'image-effects',
    'grayscale-image',
    'sepia-filter',
    'invert-colors',
    'duotone-effect',
    'posterize-image',
    'black-and-white-threshold',
    'emboss-effect',
    'edge-detection',
    'photo-to-pencil-sketch',
    'halftone-generator',
    'pixelate-image',
    'colorize-image',
    'vignette',
    'film-grain',
    'blur-image',
    'sharpen-image',
    'gamma-correction',
    'hue-shift',
    'solarize',
    'color-blindness-simulator',
    'image-viewer',
    'image-flipper',
    'batch-rotate-flip-crop',
    'batch-rotate',
    'batch-crop-to-ratio',
    'add-border-and-frame',
    'rounded-corners',
    'circle-crop',
    'stitch-screenshots',
    'stitch-images-side-by-side',
    'browser-mockup',
    'macos-window-frame',
    'windows-window-frame',
    'phone-mockup',
    'laptop-mockup',
    'jpg-to-png',
    'png-to-jpg',
    'jpg-to-webp',
    'png-to-webp',
    'webp-to-jpg',
    'webp-to-png',
    'avif-to-jpg',
    'avif-to-png',
    'bmp-to-png',
    'gif-to-png',
    'gif-maker',
    'favicon-generator',
    'image-to-ico',
    'app-icon-generator',
    'sprite-sheet-generator',
    'batch-image-processor',
    'extract-pdf-images',
    'svg-to-png',
    'gif-frame-extractor',
    'remove-background',
    'upscale-image',
    'portrait-background-blur',
    'image-to-text',
    'add-text-to-image',
    'edit-image',
    'image-to-ascii-art',
    'letter-emoji-favicon',
    'placeholder-image',
    'background-generator',
    'mesh-gradient-generator',
    'pattern-generator',
    'noise-texture-generator',
    'css-pattern-generator',
    'meme-generator',
    'add-caption-to-image',
    'image-to-base64',
    'webcam-photo',
] as const;
const IMAGES_FILTER_IDS: Record<Exclude<ImagesFilter, 'all'>, readonly string[]> = {
    image: [],
    svg: [
        'image-converter',
        'favicon-generator',
        'image-to-ico',
        'app-icon-generator',
        'svg-to-png',
    ],
    pdf: ['pdf-to-images', 'extract-pdf-images'],
};
const PDF_RECOMMENDED_IDS = [
    'pdf-editor',
    'pdf-studio',
    'compress-pdf',
    'unlock-pdf',
    'images-to-pdf',
    'merge-pdf',
    'split-pdf',
    'pdf-to-images',
    'redact-pdf',
    'pdf-viewer',
    'extract-pages',
    'delete-pages',
    'reorder-pdf-pages',
    'duplicate-pages',
    'reverse-pages',
    'pdf-annotator',
    'sign-pdf',
    'pdf-to-text',
    'pdf-metadata-viewer',
    'remove-pdf-metadata',
    'pdf-size-analyzer',
    'add-watermark',
    'add-page-numbers',
    'pdf-screenshot',
    'remove-pages-by-range',
    'compare-pdfs',
    'pdf-header-and-footer',
    'add-date-to-pdf',
    'bates-numbering',
    'flatten-pdf-form',
    'pdf-structure-inspector',
    'pdf-page-counter',
    'pdf-page-size',
    'pdf-version-checker',
    'pdf-font-inspector',
    'pdf-attachment-extractor',
    'pdf-color-space-inspector',
    'rasterize-pdf',
    'pdf-to-black-and-white',
    'text-to-pdf',
    'markdown-to-pdf',
    'word-to-pdf',
    'powerpoint-to-pdf',
    'excel-to-pdf',
    'html-to-pdf',
    'pdf-word-counter',
    'pdf-to-html',
    'pdf-presentation-mode',
    'pdf-to-markdown',
    'word-to-markdown',
    'pdf-to-webp',
    'pdf-to-jpg',
    'pdf-to-png',
    'extract-odd-or-even-pages',
    'protect-pdf',
    'change-pdf-password',
    'restrict-pdf-permissions',
    'n-up-pdf',
    'pdf-booklet-maker',
    'crop-pdf',
    'resize-pdf-pages',
    'add-margins-to-pdf',
    'merge-front-and-back-scans',
    'latex-editor',
] as const;
const PDF_FILTER_IDS: Record<Exclude<PdfFilter, 'all'>, readonly string[]> = {
    pdf: PDF_RECOMMENDED_IDS.filter(
        (id) =>
            ![
                'images-to-pdf',
                'text-to-pdf',
                'markdown-to-pdf',
                'word-to-pdf',
                'powerpoint-to-pdf',
                'excel-to-pdf',
                'html-to-pdf',
            ].includes(id),
    ),
    image: ['images-to-pdf'],
    text: ['text-to-pdf'],
    markdown: ['markdown-to-pdf'],
    html: ['html-to-pdf'],
};
const PDF_RELATED_IDS = ['pdf-to-images'] as const;
export const FAVOURITES_ID = 'favourites';
export const RECENT_ID = 'recent';

const isHit = (hit: ToolHit | undefined): hit is ToolHit => hit !== undefined;

export function favouritesGroup(ids: string[]): CatalogGroup {
    return collectionOf(FAVOURITES_ID, 'Favorites', ids);
}

export function recentGroup(ids: string[]): CatalogGroup {
    return collectionOf(RECENT_ID, 'Recent', ids);
}

console.assert(
    favouritesGroup(['__none__']).sections.length === 0,
    'unknown favourites are left out',
);

export default function BrowsePage({ state, groupId }: { state: string; groupId?: string }) {
    const navigate = useNavigate();
    const [section, setSection] = useState('');
    const [query, setQuery] = useState(state === 'empty' ? 'heic to gif' : '');
    const [businessSort, setBusinessSort] = useState<BusinessSort>('recommended');
    const [designSort, setDesignSort] = useState<DesignSort>('recommended');
    const [designFilter, setDesignFilter] = useState<DesignFilter>('all');
    const [mediaSort, setMediaSort] = useState<MediaSort>('recommended');
    const [mediaFilter, setMediaFilter] = useState<MediaFilter>('all');
    const [imagesSort, setImagesSort] = useState<ImagesSort>('recommended');
    const [imagesFilter, setImagesFilter] = useState<ImagesFilter>('all');
    const [pdfSort, setPdfSort] = useState<PdfSort>('recommended');
    const [pdfFilter, setPdfFilter] = useState<PdfFilter>('all');
    const favourites = useFavourites();
    const recentTools = useShellStore((store) => store.recentTools);
    const starred = groupId === FAVOURITES_ID;
    const recent = groupId === RECENT_ID;
    const smart = groupId === AI_ID;
    const collection = starred || recent || smart;
    const group = starred
        ? favouritesGroup(favourites.ids)
        : recent
          ? recentGroup(recentTools)
          : smart
            ? AI_COLLECTION
            : GROUPS.find((item) => item.id === (groupId ?? 'images'));
    if (!group) return <ErrorPage state="ready" path={`/browse/${groupId ?? ''}`} />;
    if (group.id === 'social' && groupId === 'social') return <SocialBrowse />;

    const sample = groupId === undefined;
    const hue = GROUP_HUES[group.id] ?? '#21804f';
    const icon = starred ? StarIcon : recent ? Clock01Icon : groupIcon(group.id);
    const sectionsForBrowse = browseSections(group);
    const browseCount =
        group.id === 'images' ||
        group.id === 'business' ||
        group.id === 'design' ||
        group.id === 'media'
            ? toolCount(group) + relatedTools(group.id).length
            : group.id === 'pdf'
              ? toolCount(group) + PDF_RELATED_IDS.length
              : group.id === 'utilities'
                ? sectionsForBrowse.reduce((sum, item) => sum + item.tools.length, 0)
                : toolCount(group);
    const relatedInSections =
        group.id === 'business' ||
        group.id === 'design' ||
        group.id === 'media' ||
        group.id === 'images' ||
        group.id === 'files' ||
        group.id === 'utilities' ||
        group.id === 'pdf'
            ? relatedTools(group.id)
            : [];
    const sections = [
        ...sectionsForBrowse
            .reduce(
                (map, item) => map.set(item.name, [...(map.get(item.name) ?? []), ...item.tools]),
                new Map<string, CatalogTool[]>(),
            )
            .entries(),
    ]
        .map(([name, tools]) => [name, [...tools].sort((a, b) => byName(a.name, b.name))] as const)
        .sort(([a], [b]) => byName(a, b));
    const words = query.toLowerCase().trim();
    const matches = (tool: CatalogTool) =>
        tool.name.toLowerCase().includes(words) ||
        toolDescription(tool.id).toLowerCase().includes(words);
    const label = smart ? 'AI' : group.label.toLowerCase();
    const browseTitle =
        group.id === 'business' ||
        group.id === 'design' ||
        group.id === 'media' ||
        group.id === 'pdf'
            ? `${group.label} tools`
            : group.label;
    const allGroupHits = sectionsForBrowse
        .flatMap((item) => item.tools.map((tool) => findTool(tool.id)).filter(isHit))
        .filter(
            (hit, index, hits) => hits.findIndex((item) => item.tool.id === hit.tool.id) === index,
        );
    const businessHits =
        group.id === 'business'
            ? [...allGroupHits, ...relatedInSections].filter(
                  (hit, index, hits) =>
                      hits.findIndex((item) => item.tool.id === hit.tool.id) === index,
              )
            : [];
    const designHits =
        group.id === 'design'
            ? [...allGroupHits, ...relatedInSections].filter(
                  (hit, index, hits) =>
                      hits.findIndex((item) => item.tool.id === hit.tool.id) === index,
              )
            : [];
    const mediaHits =
        group.id === 'media'
            ? [...allGroupHits, ...relatedInSections].filter(
                  (hit, index, hits) =>
                      hits.findIndex((item) => item.tool.id === hit.tool.id) === index,
              )
            : [];
    const imagesHits =
        group.id === 'images'
            ? [...allGroupHits, ...relatedInSections].filter(
                  (hit, index, hits) =>
                      hits.findIndex((item) => item.tool.id === hit.tool.id) === index,
              )
            : [];
    const pdfHits =
        group.id === 'pdf'
            ? [...allGroupHits, ...PDF_RELATED_IDS.map((id) => findTool(id)).filter(isHit)].filter(
                  (hit, index, hits) =>
                      hits.findIndex((item) => item.tool.id === hit.tool.id) === index,
              )
            : [];
    const popularBusinessIds = new Set([
        'invoice-generator',
        'receipt-generator',
        'quote-generator',
        'qr-code-generator',
    ]);
    const popularDesignIds = new Set([
        'color-picker',
        'gradient-generator',
        'svg-viewer',
        'contrast-checker',
    ]);
    const popularMediaIds = new Set([
        'audio-inspector',
        'audio-trimmer',
        'video-frame-extractor',
        'trim-video',
    ]);
    const popularImagesIds = new Set([
        'image-converter',
        'images-to-pdf',
        'image-resizer',
        'pdf-to-images',
        'exif-remover',
    ]);
    const popularPdfIds = new Set([
        'unlock-pdf',
        'images-to-pdf',
        'split-pdf',
        'pdf-to-images',
        'redact-pdf',
    ]);
    const featured =
        group.id === 'business'
            ? (['invoice-generator', 'receipt-generator', 'quote-generator']
                  .map((id) => findTool(id))
                  .filter(isHit) as ToolHit[])
            : group.id === 'design'
              ? (['color-picker', 'gradient-generator', 'svg-viewer']
                    .map((id) => findTool(id))
                    .filter(isHit) as ToolHit[])
              : group.id === 'media'
                ? (['audio-inspector', 'audio-trimmer', 'video-frame-extractor']
                      .map((id) => findTool(id))
                      .filter(isHit) as ToolHit[])
                : group.id === 'images'
                  ? (['photo-editor', 'screenshot-studio', 'image-compressor']
                        .map((id) => findTool(id))
                        .filter(isHit) as ToolHit[])
                  : group.id === 'pdf'
                    ? (['pdf-editor', 'pdf-studio', 'compress-pdf']
                          .map((id) => findTool(id))
                          .filter(isHit) as ToolHit[])
                    : group.id === 'utilities'
                      ? (['scientific-calculator', 'unit-converter', 'compound-interest']
                            .map((id) => findTool(id))
                            .filter(isHit) as ToolHit[])
                      : allGroupHits.slice(0, 3);
    const popular =
        group.id === 'business'
            ? (['qr-code-generator'].map((id) => findTool(id)).filter(isHit) as ToolHit[])
            : group.id === 'design'
              ? (['contrast-checker'].map((id) => findTool(id)).filter(isHit) as ToolHit[])
              : group.id === 'media'
                ? (['trim-video'].map((id) => findTool(id)).filter(isHit) as ToolHit[])
                : group.id === 'images'
                  ? ([
                        'image-converter',
                        'images-to-pdf',
                        'image-resizer',
                        'pdf-to-images',
                        'exif-remover',
                    ]
                        .map((id) => findTool(id))
                        .filter(isHit) as ToolHit[])
                  : group.id === 'pdf'
                    ? (['unlock-pdf', 'images-to-pdf', 'split-pdf', 'pdf-to-images', 'redact-pdf']
                          .map((id) => findTool(id))
                          .filter(isHit) as ToolHit[])
                    : group.id === 'utilities'
                      ? relatedTools(group.id).filter(
                            (hit) => hit.tool.id === 'timestamp-converter',
                        )
                      : allGroupHits.slice(3, 5);
    const otherCategories =
        !sample && !collection
            ? GROUPS.filter((item) => item.id !== group.id).map((item) => ({
                  label: item.label,
                  icon: groupIcon(item.id),
                  hue: GROUP_HUES[item.id] ?? '#21804f',
                  count:
                      item.id === 'social'
                          ? toolCount({ ...item, sections: browseSections(item, item.id) })
                          : item.id === 'images' ||
                              item.id === 'business' ||
                              item.id === 'design' ||
                              item.id === 'media'
                            ? toolCount(item) + relatedTools(item.id).length
                            : item.id === 'pdf'
                              ? toolCount(item) + PDF_RELATED_IDS.length
                              : toolCount(item),
                  onClick: () =>
                      void navigate({ to: '/browse/$groupId', params: { groupId: item.id } }),
              }))
            : [];

    return (
        <AppShell
            toolName={group.label}
            groupId={sample || collection ? undefined : group.id}
            page=""
        >
            {(size, openSearch) => {
                const phone = size === 'phone';
                let room = sample ? (phone ? 9 : 16) : Infinity;
                const shown = sections
                    .filter(([name]) => section === '' || name === section)
                    .map(([name, tools]) => {
                        const kept = tools.filter(matches).slice(0, room);
                        room -= kept.length;
                        return [name, kept] as const;
                    })
                    .filter(([, tools]) => tools.length > 0);
                const elsewhere =
                    sample || collection || section !== '' || relatedInSections.length > 0
                        ? []
                        : relatedTools(group.id)
                              .filter((hit) => matches(hit.tool))
                              .sort((a, b) => byName(a.tool.name, b.tool.name))
                              .slice(0, words ? undefined : 8);
                const headed = section === '' && (sections.length > 1 || elsewhere.length > 0);
                const landing =
                    words.length === 0 && section === '' && !sample && !starred && !recent;
                const businessList = group.id === 'business' && section === '' && !collection;
                const designList = group.id === 'design' && section === '' && !collection;
                const mediaList = group.id === 'media' && section === '' && !collection;
                const businessShown = [...businessHits]
                    .sort((a, b) => {
                        if (businessSort === 'az') return byName(a.tool.name, b.tool.name);
                        if (businessSort === 'recent') {
                            const aIndex = recentTools.indexOf(a.tool.id);
                            const bIndex = recentTools.indexOf(b.tool.id);
                            if (aIndex === -1 && bIndex === -1) return 0;
                            if (aIndex === -1) return 1;
                            if (bIndex === -1) return -1;
                            return aIndex - bIndex;
                        }
                        if (businessSort === 'popular') {
                            const aPopular = popularBusinessIds.has(a.tool.id);
                            const bPopular = popularBusinessIds.has(b.tool.id);
                            if (aPopular !== bPopular) return aPopular ? -1 : 1;
                        }
                        const aRecommended = BUSINESS_RECOMMENDED_IDS.indexOf(
                            a.tool.id as (typeof BUSINESS_RECOMMENDED_IDS)[number],
                        );
                        const bRecommended = BUSINESS_RECOMMENDED_IDS.indexOf(
                            b.tool.id as (typeof BUSINESS_RECOMMENDED_IDS)[number],
                        );
                        return (
                            (aRecommended < 0 ? BUSINESS_RECOMMENDED_IDS.length : aRecommended) -
                            (bRecommended < 0 ? BUSINESS_RECOMMENDED_IDS.length : bRecommended)
                        );
                    })
                    .filter((hit) => matches(hit.tool));
                const businessDetail = words
                    ? `${businessShown.length} of ${businessHits.length} tools · choose a tool to open its workspace`
                    : `${businessHits.length} tools · choose a tool to open its workspace`;
                const designMatches = (hit: ToolHit) =>
                    (designFilter === 'all' ||
                        DESIGN_FILTER_IDS[designFilter].includes(hit.tool.id)) &&
                    matches(hit.tool);
                const designShown = [...designHits].filter(designMatches).sort((a, b) => {
                    if (designSort === 'az') return byName(a.tool.name, b.tool.name);
                    if (designSort === 'recent') {
                        const aIndex = recentTools.indexOf(a.tool.id);
                        const bIndex = recentTools.indexOf(b.tool.id);
                        if (aIndex === -1 && bIndex === -1) return 0;
                        if (aIndex === -1) return 1;
                        if (bIndex === -1) return -1;
                        return aIndex - bIndex;
                    }
                    if (designSort === 'popular') {
                        const aPopular = popularDesignIds.has(a.tool.id);
                        const bPopular = popularDesignIds.has(b.tool.id);
                        if (aPopular !== bPopular) return aPopular ? -1 : 1;
                    }
                    const aRecommended = DESIGN_RECOMMENDED_IDS.indexOf(
                        a.tool.id as (typeof DESIGN_RECOMMENDED_IDS)[number],
                    );
                    const bRecommended = DESIGN_RECOMMENDED_IDS.indexOf(
                        b.tool.id as (typeof DESIGN_RECOMMENDED_IDS)[number],
                    );
                    return (
                        (aRecommended < 0 ? DESIGN_RECOMMENDED_IDS.length : aRecommended) -
                        (bRecommended < 0 ? DESIGN_RECOMMENDED_IDS.length : bRecommended)
                    );
                });
                const designDetail = words
                    ? `${designShown.length} of ${designHits.length} tools · choose a tool to open its workspace`
                    : `${designHits.length} tools · choose a tool to open its workspace`;
                const mediaMatches = (hit: ToolHit) =>
                    (mediaFilter === 'all' ||
                        MEDIA_FILTER_IDS[mediaFilter].includes(hit.tool.id)) &&
                    matches(hit.tool);
                const mediaShown = [...mediaHits].filter(mediaMatches).sort((a, b) => {
                    if (mediaSort === 'az') return byName(a.tool.name, b.tool.name);
                    if (mediaSort === 'recent') {
                        const aIndex = recentTools.indexOf(a.tool.id);
                        const bIndex = recentTools.indexOf(b.tool.id);
                        if (aIndex === -1 && bIndex === -1) return 0;
                        if (aIndex === -1) return 1;
                        if (bIndex === -1) return -1;
                        return aIndex - bIndex;
                    }
                    if (mediaSort === 'popular') {
                        const aPopular = popularMediaIds.has(a.tool.id);
                        const bPopular = popularMediaIds.has(b.tool.id);
                        if (aPopular !== bPopular) return aPopular ? -1 : 1;
                    }
                    const aRecommended = MEDIA_RECOMMENDED_IDS.indexOf(
                        a.tool.id as (typeof MEDIA_RECOMMENDED_IDS)[number],
                    );
                    const bRecommended = MEDIA_RECOMMENDED_IDS.indexOf(
                        b.tool.id as (typeof MEDIA_RECOMMENDED_IDS)[number],
                    );
                    return (
                        (aRecommended < 0 ? MEDIA_RECOMMENDED_IDS.length : aRecommended) -
                        (bRecommended < 0 ? MEDIA_RECOMMENDED_IDS.length : bRecommended)
                    );
                });
                const mediaDetail = words
                    ? `${mediaShown.length} of ${mediaHits.length} tools · choose a tool to open its workspace`
                    : `${mediaHits.length} tools · choose a tool to open its workspace`;
                const imagesList = group.id === 'images' && section === '' && !collection;
                const imagesMatches = (hit: ToolHit) =>
                    (imagesFilter === 'all' ||
                        (imagesFilter === 'image'
                            ? allGroupHits.some((item) => item.tool.id === hit.tool.id)
                            : IMAGES_FILTER_IDS[imagesFilter].includes(hit.tool.id))) &&
                    matches(hit.tool);
                const imagesShown = [...imagesHits].filter(imagesMatches).sort((a, b) => {
                    if (imagesSort === 'az') return byName(a.tool.name, b.tool.name);
                    if (imagesSort === 'recent') {
                        const aIndex = recentTools.indexOf(a.tool.id);
                        const bIndex = recentTools.indexOf(b.tool.id);
                        if (aIndex === -1 && bIndex === -1) return 0;
                        if (aIndex === -1) return 1;
                        if (bIndex === -1) return -1;
                        return aIndex - bIndex;
                    }
                    if (imagesSort === 'popular') {
                        const aPopular = popularImagesIds.has(a.tool.id);
                        const bPopular = popularImagesIds.has(b.tool.id);
                        if (aPopular !== bPopular) return aPopular ? -1 : 1;
                    }
                    const aRecommended = IMAGES_RECOMMENDED_IDS.indexOf(
                        a.tool.id as (typeof IMAGES_RECOMMENDED_IDS)[number],
                    );
                    const bRecommended = IMAGES_RECOMMENDED_IDS.indexOf(
                        b.tool.id as (typeof IMAGES_RECOMMENDED_IDS)[number],
                    );
                    return (
                        (aRecommended < 0 ? IMAGES_RECOMMENDED_IDS.length : aRecommended) -
                        (bRecommended < 0 ? IMAGES_RECOMMENDED_IDS.length : bRecommended)
                    );
                });
                const imagesDetail =
                    words || imagesFilter !== 'all'
                        ? `${imagesShown.length} of ${imagesHits.length} tools · choose a tool to open its workspace`
                        : `${imagesHits.length} tools · choose a tool to open its workspace`;
                const pdfList = group.id === 'pdf' && section === '' && !collection;
                const pdfMatches = (hit: ToolHit) =>
                    (pdfFilter === 'all' ||
                        (pdfFilter === 'pdf'
                            ? ![
                                  'images-to-pdf',
                                  'text-to-pdf',
                                  'markdown-to-pdf',
                                  'word-to-pdf',
                                  'powerpoint-to-pdf',
                                  'excel-to-pdf',
                                  'html-to-pdf',
                                  'latex-editor',
                              ].includes(hit.tool.id)
                            : PDF_FILTER_IDS[pdfFilter].includes(hit.tool.id))) &&
                    matches(hit.tool);
                const pdfShown = [...pdfHits].filter(pdfMatches).sort((a, b) => {
                    if (pdfSort === 'az') return byName(a.tool.name, b.tool.name);
                    if (pdfSort === 'recent') {
                        const aIndex = recentTools.indexOf(a.tool.id);
                        const bIndex = recentTools.indexOf(b.tool.id);
                        if (aIndex === -1 && bIndex === -1) return 0;
                        if (aIndex === -1) return 1;
                        if (bIndex === -1) return -1;
                        return aIndex - bIndex;
                    }
                    if (pdfSort === 'popular') {
                        const aPopular = popularPdfIds.has(a.tool.id);
                        const bPopular = popularPdfIds.has(b.tool.id);
                        if (aPopular !== bPopular) return aPopular ? -1 : 1;
                    }
                    const aRecommended = PDF_RECOMMENDED_IDS.indexOf(
                        a.tool.id as (typeof PDF_RECOMMENDED_IDS)[number],
                    );
                    const bRecommended = PDF_RECOMMENDED_IDS.indexOf(
                        b.tool.id as (typeof PDF_RECOMMENDED_IDS)[number],
                    );
                    return (
                        (aRecommended < 0 ? PDF_RECOMMENDED_IDS.length : aRecommended) -
                        (bRecommended < 0 ? PDF_RECOMMENDED_IDS.length : bRecommended)
                    );
                });
                const pdfDetail =
                    words || pdfFilter !== 'all'
                        ? `${pdfShown.length} of ${pdfHits.length} tools · choose a tool to open its workspace`
                        : `${pdfHits.length} tools · choose a tool to open its workspace`;
                const open = (id: string) =>
                    void navigate({ to: '/tools/$toolId', params: { toolId: id } });
                const renderTool = (
                    hit: ToolHit,
                    index: number,
                    detail = toolDescription(hit.tool.id),
                ) => (
                    <ToolCard
                        key={`${hit.tool.id}-${index}`}
                        art={<ToolArt recipe={toolArt(hit.tool, hit.group.id, hit.section.name)} />}
                        title={hit.tool.name}
                        detail={detail}
                        ai={!smart && isAiTool(hit.tool.id)}
                        onClick={() => open(hit.tool.id)}
                    />
                );
                const renderHighlight = (hit: ToolHit, index: number) => (
                    <StarterCard
                        key={`${hit.tool.id}-${index}`}
                        art={<ToolArt recipe={toolArt(hit.tool, hit.group.id, hit.section.name)} />}
                        title={hit.tool.name}
                        detail={toolDescription(hit.tool.id)}
                        action="Open"
                        icon={ArrowRight02Icon}
                        onClick={() => open(hit.tool.id)}
                    />
                );
                return (
                    <LauncherBody>
                        <GroupHeader
                            glyph={<GroupGlyph icon={icon} hue={hue} size={36} />}
                            title={browseTitle}
                            detail={
                                starred
                                    ? `${toolCount(group)} tools you starred`
                                    : recent
                                      ? `${toolCount(group)} tools you opened recently`
                                      : smart
                                        ? `${toolCount(group)} tools that run a model on your device; files and text stay here. Each opens in its own group.`
                                        : group.id === 'media'
                                          ? `Inspect and trim audio, extract video frames, make GIFs · ${browseCount} tools`
                                          : group.id === 'images'
                                            ? `Edit, convert, optimize and transform images locally · ${browseCount} tools`
                                            : group.id === 'pdf'
                                              ? 'Work with PDFs privately. Merge, split, organize, sign and convert.'
                                              : LOCAL_GROUPS.has(group.id)
                                                ? `${browseCount} tools that work on your device; nothing is uploaded`
                                                : group.id === 'design'
                                                  ? `Color, gradients, CSS, SVG and typography · ${browseCount} tools`
                                                  : group.id === 'business'
                                                    ? `Invoices, receipts, quotes and the numbers behind a business · ${browseCount} tools`
                                                    : `${browseCount} tools`
                            }
                        >
                            <FilterBox>
                                <Input
                                    icon={Search01Icon}
                                    placeholder={`Filter ${label} tools`}
                                    aria-label={`Filter ${label} tools`}
                                    value={query}
                                    onChange={(event) => setQuery(event.target.value)}
                                />
                            </FilterBox>
                        </GroupHeader>
                        {group.id === 'media' ? (
                            <ControlBar>
                                {(
                                    [
                                        ['all', 'All', browseCount],
                                        [
                                            'video',
                                            'Works with Video',
                                            MEDIA_FILTER_IDS.video.length,
                                        ],
                                        [
                                            'audio',
                                            'Works with Audio',
                                            MEDIA_FILTER_IDS.audio.length,
                                        ],
                                        [
                                            'image',
                                            'Works with Image',
                                            MEDIA_FILTER_IDS.image.length,
                                        ],
                                    ] as const
                                ).map(([value, label, count]) => (
                                    <FilterChip
                                        key={value}
                                        on={mediaFilter === value}
                                        onClick={() => setMediaFilter(value)}
                                    >
                                        {`${label} · ${count}`}
                                    </FilterChip>
                                ))}
                            </ControlBar>
                        ) : group.id === 'design' ? (
                            <ControlBar>
                                {(
                                    [
                                        ['all', 'All', browseCount],
                                        ['svg', 'Works with SVG', DESIGN_FILTER_IDS.svg.length],
                                        [
                                            'image',
                                            'Works with Image',
                                            DESIGN_FILTER_IDS.image.length,
                                        ],
                                        ['font', 'Works with Font', DESIGN_FILTER_IDS.font.length],
                                        ['text', 'Works with Text', DESIGN_FILTER_IDS.text.length],
                                    ] as const
                                ).map(([value, label, count]) => (
                                    <FilterChip
                                        key={value}
                                        on={designFilter === value}
                                        onClick={() => setDesignFilter(value)}
                                    >
                                        {`${label} · ${count}`}
                                    </FilterChip>
                                ))}
                            </ControlBar>
                        ) : group.id === 'images' ? (
                            <ControlBar>
                                {(
                                    [
                                        ['all', 'All', browseCount],
                                        ['image', 'Works with Image', toolCount(group)],
                                        ['svg', 'Works with SVG', IMAGES_FILTER_IDS.svg.length],
                                        ['pdf', 'Works with PDF', IMAGES_FILTER_IDS.pdf.length],
                                    ] as const
                                ).map(([value, label, count]) => (
                                    <FilterChip
                                        key={value}
                                        on={imagesFilter === value}
                                        onClick={() => setImagesFilter(value)}
                                    >
                                        {`${label} · ${count}`}
                                    </FilterChip>
                                ))}
                            </ControlBar>
                        ) : group.id === 'pdf' ? (
                            <ControlBar>
                                {(
                                    [
                                        ['all', 'All', browseCount],
                                        ['pdf', 'Works with PDF', 56],
                                        ['image', 'Works with Image', 1],
                                        ['text', 'Works with Text', 1],
                                        ['markdown', 'Works with Markdown', 1],
                                        ['html', 'Works with HTML', 1],
                                    ] as const
                                ).map(([value, label, count]) => (
                                    <FilterChip
                                        key={value}
                                        on={pdfFilter === value}
                                        onClick={() => setPdfFilter(value)}
                                    >
                                        {`${label} · ${count}`}
                                    </FilterChip>
                                ))}
                            </ControlBar>
                        ) : group.id === 'business' ? null : (
                            <ControlBar>
                                {[
                                    ['', browseCount] as const,
                                    ...sections.map(
                                        ([name, tools]) => [name, tools.length] as const,
                                    ),
                                ]
                                    .slice(0, sample && phone ? 3 : undefined)
                                    .map(([name, count]) => (
                                        <FilterChip
                                            key={name}
                                            on={section === name}
                                            onClick={() => setSection(name)}
                                        >
                                            {`${name || 'All'} · ${count}`}
                                        </FilterChip>
                                    ))}
                            </ControlBar>
                        )}
                        {starred && favourites.ids.length === 0 ? (
                            <NoMatch
                                icon={StarIcon}
                                title="No favorites yet"
                                detail="Use Add to Favorites in a tool’s task bar, or right-click a tool, and it appears here."
                            >
                                <Button onClick={() => openSearch()}>Find a tool</Button>
                            </NoMatch>
                        ) : recent && recentTools.length === 0 ? (
                            <NoMatch
                                icon={Clock01Icon}
                                title="No recent tools yet"
                                detail="Open a tool and it will appear here for quick access."
                            >
                                <Button onClick={() => openSearch()}>Find a tool</Button>
                            </NoMatch>
                        ) : shown.length === 0 &&
                          elsewhere.length === 0 &&
                          (!businessList || businessShown.length === 0) &&
                          (!designList || designShown.length === 0) &&
                          (!imagesList || imagesShown.length === 0) &&
                          (!mediaList || mediaShown.length === 0) &&
                          (!pdfList || pdfShown.length === 0) ? (
                            <NoMatch
                                icon={Search01Icon}
                                title={`No tools match “${query}”`}
                                detail="Try a shorter word, or search all groups for it."
                            >
                                <Button onClick={() => openSearch(query)}>Search all groups</Button>
                            </NoMatch>
                        ) : (
                            <ToolList scroll={!sample}>
                                {landing && featured.length ? (
                                    <>
                                        <ToolSection
                                            title="Featured"
                                            detail={`Start with the tools people use most for ${group.label.toLowerCase()} work.`}
                                            columns="three"
                                        >
                                            {featured.map(renderHighlight)}
                                        </ToolSection>
                                        {popular.length ? (
                                            <ToolSection
                                                title="Popular"
                                                detail="Quick ways to get started."
                                                columns="two"
                                            >
                                                {popular.map(renderHighlight)}
                                            </ToolSection>
                                        ) : null}
                                    </>
                                ) : null}
                                {imagesList ? (
                                    <>
                                        <ControlBar flushLeft>
                                            {(
                                                [
                                                    ['recommended', 'Recommended'],
                                                    ['popular', 'Popular'],
                                                    ['recent', 'Recently used'],
                                                    ['az', 'A–Z'],
                                                ] as const
                                            ).map(([value, label]) => (
                                                <FilterChip
                                                    key={value}
                                                    on={imagesSort === value}
                                                    onClick={() => setImagesSort(value)}
                                                >
                                                    {label}
                                                </FilterChip>
                                            ))}
                                        </ControlBar>
                                        <ToolSection title="All Images tools" detail={imagesDetail}>
                                            {imagesShown.map((hit, index) =>
                                                renderTool(hit, index),
                                            )}
                                        </ToolSection>
                                    </>
                                ) : mediaList ? (
                                    <>
                                        <ControlBar flushLeft>
                                            {(
                                                [
                                                    ['recommended', 'Recommended'],
                                                    ['popular', 'Popular'],
                                                    ['recent', 'Recently used'],
                                                    ['az', 'A–Z'],
                                                ] as const
                                            ).map(([value, label]) => (
                                                <FilterChip
                                                    key={value}
                                                    on={mediaSort === value}
                                                    onClick={() => setMediaSort(value)}
                                                >
                                                    {label}
                                                </FilterChip>
                                            ))}
                                        </ControlBar>
                                        <ToolSection title="All Media tools" detail={mediaDetail}>
                                            {mediaShown.map((hit, index) => renderTool(hit, index))}
                                        </ToolSection>
                                    </>
                                ) : designList ? (
                                    <>
                                        <ControlBar flushLeft>
                                            {(
                                                [
                                                    ['recommended', 'Recommended'],
                                                    ['popular', 'Popular'],
                                                    ['recent', 'Recently used'],
                                                    ['az', 'A–Z'],
                                                ] as const
                                            ).map(([value, label]) => (
                                                <FilterChip
                                                    key={value}
                                                    on={designSort === value}
                                                    onClick={() => setDesignSort(value)}
                                                >
                                                    {label}
                                                </FilterChip>
                                            ))}
                                        </ControlBar>
                                        <ToolSection title="All Design tools" detail={designDetail}>
                                            {designShown.map((hit, index) =>
                                                renderTool(hit, index),
                                            )}
                                        </ToolSection>
                                    </>
                                ) : businessList ? (
                                    <>
                                        <ControlBar flushLeft>
                                            {(
                                                [
                                                    ['recommended', 'Recommended'],
                                                    ['popular', 'Popular'],
                                                    ['recent', 'Recently used'],
                                                    ['az', 'A–Z'],
                                                ] as const
                                            ).map(([value, label]) => (
                                                <FilterChip
                                                    key={value}
                                                    on={businessSort === value}
                                                    onClick={() => setBusinessSort(value)}
                                                >
                                                    {label}
                                                </FilterChip>
                                            ))}
                                        </ControlBar>
                                        <ToolSection
                                            title="All Business tools"
                                            detail={businessDetail}
                                        >
                                            {businessShown.map((hit, index) =>
                                                renderTool(hit, index),
                                            )}
                                        </ToolSection>
                                    </>
                                ) : pdfList ? (
                                    <>
                                        <ControlBar flushLeft>
                                            {(
                                                [
                                                    ['recommended', 'Recommended'],
                                                    ['popular', 'Popular'],
                                                    ['recent', 'Recently used'],
                                                    ['az', 'A–Z'],
                                                ] as const
                                            ).map(([value, label]) => (
                                                <FilterChip
                                                    key={value}
                                                    on={pdfSort === value}
                                                    onClick={() => setPdfSort(value)}
                                                >
                                                    {label}
                                                </FilterChip>
                                            ))}
                                        </ControlBar>
                                        <ToolSection title="All PDF tools" detail={pdfDetail}>
                                            {pdfShown.map((hit, index) => renderTool(hit, index))}
                                        </ToolSection>
                                    </>
                                ) : collection && section === '' ? (
                                    <ToolSection
                                        title={`All ${group.label} tools`}
                                        detail={`${browseCount} tools · choose a tool to open its workspace`}
                                    >
                                        {shown.flatMap(([, tools]) =>
                                            tools.map((tool, index) => {
                                                const hit = findTool(tool.id);
                                                return hit ? renderTool(hit, index) : null;
                                            }),
                                        )}
                                    </ToolSection>
                                ) : (
                                    shown.map(([name, tools]) => (
                                        <ToolSection key={name} title={headed ? name : undefined}>
                                            {tools.map((tool, index) => {
                                                const hit = findTool(tool.id);
                                                return hit ? renderTool(hit, index) : null;
                                            })}
                                        </ToolSection>
                                    ))
                                )}
                                {elsewhere.length ? (
                                    <ToolSection title="Also useful, from other groups">
                                        {elsewhere.map((hit, index) =>
                                            renderTool(
                                                hit,
                                                index,
                                                `In ${hit.group.label} · ${toolDescription(hit.tool.id)}`,
                                            ),
                                        )}
                                    </ToolSection>
                                ) : null}
                                {landing && otherCategories.length ? (
                                    <CategoryLinks items={otherCategories} />
                                ) : null}
                            </ToolList>
                        )}
                    </LauncherBody>
                );
            }}
        </AppShell>
    );
}

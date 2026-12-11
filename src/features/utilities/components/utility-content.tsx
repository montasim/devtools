import { lazy, useSyncExternalStore } from 'react';

import type { TaskId } from '@/features/json/tasks/registry';
import type { Operation } from '@/features/security/components/security-workspace';
import { PageSkeleton } from '@/features/security/components/skeletons';
import { TASKS } from '@/features/json/tasks/registry';
import { DESIGN_TASK_IDS, isDesignTask } from '@/features/design/specs';
import { SOCIAL_TASK_IDS, isSocialImage, isSocialTask, socialSlug } from '@/features/social/specs';
import { isPrivacyTask, isRandomTask } from '@/features/security/parity-specs';
import { isLocalFilesTask } from '@/features/files/specs';
import { isImageWorkflow } from '@/features/image/image-workflows';
import { isPdfWorkflow } from '@/features/pdf/pdf-workflows';
import { isMediaTask } from '@/features/media/media-workflows';
import { DEVELOPER_TASKS, isDeveloperTask } from '@/features/developer/specs';
import { EVERYDAY_SPECS, everydayId, isEverydayTask, isLiveClock } from '@/features/everyday/specs';
import { DOCUMENT_TASKS, isDocumentTask } from '@/features/business/specs';
import {
    CSV_TASK_IDS,
    isCsvDataTask,
    isStatsTask,
    STATS_TASK_IDS,
} from '@/features/data-tools/specs';

/*
 * The generator, converter and reference pages, each loaded when first opened. They share the
 * security tools' page shell (task bar, Save · Share, My library, skeletons).
 */
const named = <K extends string>(
    load: () => Promise<Record<K, React.ComponentType<Props>>>,
    name: K,
) => lazy(() => load().then((m) => ({ default: m[name] })));
type Props = { operation: Operation; task: TaskId };

const reference = () => import('./reference-tools');
const HttpStatus = named(reference, 'HttpStatusReference');
const MimeTypes = named(reference, 'MimeTypesReference');
const ContentTypes = named(reference, 'ContentTypesReference');
const Ascii = named(() => import('./ascii-table'), 'AsciiReference');

const Ids = lazy(() => import('./ids'));
const QrCode = lazy(() => import('./qr-code'));
const GitBranch = lazy(() => import('./git-branch'));
const Cron = lazy(() => import('./cron'));
const UrlShortener = lazy(() => import('./url-shortener'));
const Timestamp = lazy(() => import('./timestamp'));
const DateCalc = lazy(() => import('./date-calc'));
const WorldClock = lazy(() => import('./world-clock'));
const TimezoneBrowser = lazy(() => import('./timezone-browser'));
const Units = lazy(() => import('./units'));
const CssUnits = lazy(() => import('./css-units'));
const NumberBase = lazy(() => import('./number-base'));
const ColorPicker = lazy(() => import('./color-picker'));
const ColorPalette = lazy(() => import('./color-palette'));
const Regex = lazy(() => import('./regex'));
const Playground = lazy(() => import('./playground'));
const SvgOptimizer = lazy(() => import('./svg-optimizer'));
const EmailChecker = lazy(() => import('./email-check'));
const SpamWords = lazy(() => import('./spam-words'));
const ApiBuilder = lazy(() => import('@/features/network/components/api-builder'));
const CurlPage = lazy(() => import('@/features/network/components/curl-page'));
const WebSocketTester = lazy(() => import('@/features/network/components/websocket'));
const WebhookInbox = lazy(() => import('@/features/network/components/webhook'));
const CorsChecker = lazy(() => import('@/features/network/components/cors'));
const DnsLookup = lazy(() => import('@/features/network/components/dns'));
const IpTools = lazy(() => import('@/features/network/components/ip-tools'));
const HeadersPage = lazy(() => import('@/features/network/components/headers-page'));
const SecurityHeaders = lazy(() => import('@/features/network/components/security-headers'));
const CspBuilder = lazy(() => import('@/features/network/components/csp-builder'));
const UserAgentPage = lazy(() => import('@/features/network/components/user-agent'));
const StunTurn = lazy(() => import('@/features/network/components/stun-turn'));
const RssPage = lazy(() => import('@/features/network/components/rss'));
const SamplePage = lazy(() => import('@/features/sample/components/sample-page'));
const ShareText = lazy(() => import('@/features/share/components/share-text'));
const ToolApiPage = lazy(() => import('@/features/api/components/api-page'));
const Chmod = lazy(() => import('./chmod'));
const Semver = lazy(() => import('./semver'));
const ProjectFiles = lazy(() => import('./project-files'));
const ExcelPage = lazy(() => import('./excel-page'));
const DockerPage = lazy(() => import('./docker-page'));
const BinaryPage = lazy(() => import('./binary-page'));
const HashCost = lazy(() => import('@/features/security/components/hash-cost'));
const Lorem = lazy(() => import('./lorem'));
const HtmlHead = lazy(() => import('./html-head'));
const JwtTool = lazy(() => import('@/features/security/components/jwt-tool'));
const AesTool = lazy(() => import('@/features/security/components/aes-tool'));
const TotpTool = lazy(() => import('@/features/security/components/totp-tool'));
const JqPage = lazy(() => import('@/features/jq/jq-page'));
const SslCheck = lazy(() => import('@/features/network/components/ssl'));
const WhoisLookup = lazy(() => import('@/features/network/components/whois'));
const OgPreview = lazy(() => import('@/features/network/components/og-preview'));
const RobotsPage = lazy(() => import('@/features/network/components/robots'));
const GraphqlPage = lazy(() => import('@/features/graphql/graphql-page'));
const Redactor = lazy(() => import('@/features/security/components/redactor'));
const EmailReader = lazy(() => import('@/features/email/components/email-reader-page'));
const EmailHeaders = lazy(() => import('@/features/email/components/email-header-page'));
const ConverterTools = lazy(() => import('./converter-tools'));
const StopwatchPage = lazy(() => import('./stopwatch-page'));
const InspectorTools = lazy(() => import('./inspector-tools'));
const JavaScriptRunPage = lazy(() => import('./javascript-run-page'));
const MermaidPage = lazy(() => import('@/features/diagrams/mermaid-page'));
const DbPage = lazy(() => import('@/features/diagrams/db-page'));
const MediaPage = lazy(() => import('@/features/media-metadata/media-page'));
const TokenCounter = lazy(() => import('./token-counter'));
const MeaningText = lazy(() => import('./meaning-text'));
const TranslateText = lazy(() => import('./translate-text'));
const PdfPage = lazy(() => import('@/features/pdf/pdf-page'));
const PdfWorkflowPage = lazy(() => import('@/features/pdf/pdf-workflow-page'));
const MediaWorkflowPage = lazy(() => import('@/features/media/media-workflow-page'));
const DeveloperPage = lazy(() => import('@/features/developer/developer-page'));
const EverydayPage = lazy(() => import('@/features/everyday/everyday-page'));
const BusinessDocumentPage = lazy(() => import('@/features/business/document-page'));
const FileTextPage = lazy(() => import('@/features/text-files/file-text-page'));
const DesignPage = lazy(() => import('@/features/design/design-page'));
const SocialImagePage = lazy(() => import('@/features/social/social-image-page'));
const SocialTextPage = lazy(() => import('@/features/social/social-text-page'));
const CsvStudioPage = lazy(() => import('@/features/data-tools/csv-studio-page'));
const SimpleDataPage = lazy(() => import('@/features/data-tools/simple-data-page'));
const LocalFilePage = lazy(() => import('@/features/security/components/local-file-page'));
const FilesPage = lazy(() => import('@/features/files/files-page'));
const RedactFilePage = lazy(() => import('@/features/security/components/redact-file-page'));
const RandomValuesPage = lazy(() => import('@/features/security/components/random-values-page'));
const LatexPage = lazy(() => import('@/features/text-files/latex-page'));
const HarViewer = lazy(() => import('@/features/network/components/har-viewer'));
const ImagePage = lazy(() => import('@/features/image/image-page'));
const ImageWorkflowPage = lazy(() => import('@/features/image/image-workflow-page'));
/** Pages whose result follows what you type or pick (they publish it; no Run step). */
export const UTILITY_LIVE = new Set<TaskId>([
    ...DEVELOPER_TASKS,
    ...DOCUMENT_TASKS,
    ...EVERYDAY_SPECS.filter(([, slug]) => !isLiveClock(slug)).map(([, slug]) => everydayId(slug)),
    ...CSV_TASK_IDS,
    ...STATS_TASK_IDS,
    'sample-mock-csv',
    ...DESIGN_TASK_IDS,
    ...SOCIAL_TASK_IDS,
    'html-head-generate',
    'time-stopwatch',
    'mermaid-render',
    'db-diagram-edit',
    'html-jsx',
    'svg-css',
    'check-crc',
    'check-luhn',
    'cert-details',
    'xml-inspect',
    'url-shorten',
    'http-status-ref',
    'mime-ref',
    'content-type-ref',
    'ascii-ref',
    'id-uuid',
    'id-ulid',
    'id-nanoid',
    'qr-create',
    'git-branch-name',
    'cron-build',
    'timestamp-convert',
    'timestamp-diff',
    'timestamp-add',
    'tz-world-clock',
    'tz-browse',
    'unit-data',
    'unit-time',
    'unit-timezone',
    'css-unit-convert',
    'number-base-convert',
    'color-picker',
    'color-palette',
    'regex-test',
    'regex-escape',
    'web-playground',
    'web-live',
    'svg-optimize',
    'svg-preview',
    'temp-email-check',
    'temp-email-api',
    'free-email-check',
    'spam-check',
    'spam-browse',
    'spam-api',
    'json-api',
    'timestamp-api',
    'tz-api',
    'units-api',
    'css-unit-api',
    'base-api',
    'color-api',
    'status-api',
    'mime-api',
    'ctype-api',
    'ascii-api',
    'free-email-api',
    'request-api',
    'curl-api',
    'webhook-api',
    'cors-api',
    'dns-api',
    'ip-api',
    'headers-api',
    'ua-api',
    'rss-api',
    'css-api',
    'js-api',
    'html-api',
    'text-api',
    'regex-api',
    'ids-api',
    'qr-api',
    'branch-api',
    'cron-api',
    'short-api',
    'share-api',
    'hash-api',
    'phrase-api',
    'rsa-api',
    'cert-api',
    'password-api',
    'xml-api',
    'yaml-api',
    'toml-api',
    'env-api',
    'csv-api',
    'sql-api',
    'md-api',
    'sample-api',
    'b64-api',
    'url-api',
    'entity-api',
    'uni-api',
    'emoji-api',
    'fancy-api',
    'leet-api',
    'art-api',
    'api-request',
    'api-load',
    'curl-convert',
    'curl-run',
    'ws-test',
    'webhook-inbox',
    'cors-check',
    'dns-lookup',
    'ip-analyze',
    'ip-cidr',
    'headers-parse',
    'headers-security',
    'csp-build',
    'ua-analyze',
    'ua-samples',
    'stun-check',
    'turn-check',
    'rss-analyze',
    'rss-url',
    'sample-generate',
    'sample-library',
    'text-share',
    'chmod-calc',
    'chmod-api',
    'password-cost',
    'semver-check',
    'semver-sort',
    'semver-api',
    'gitignore-generate',
    'csv-from-excel',
    'csv-to-excel',
    'license-generate',
    'project-files-api',
    'docker-to-compose',
    'compose-to-docker',
    'docker-api',
    'msgpack-decode',
    'msgpack-encode',
    'cbor-decode',
    'cbor-encode',
    'protobuf-decode',
    'binary-api',
    'lorem-generate',
    'lorem-api',
    'jwt-decode',
    'jwt-sign',
    'jwt-api',
    'aes-encrypt',
    'aes-decrypt',
    'encrypt-api',
    'totp-code',
    'totp-setup',
    'totp-api',
    'jq-api',
    'ssl-check',
    'ssl-api',
    'whois-lookup',
    'whois-api',
    'og-preview',
    'og-api',
    'robots-check',
    'sitemap-check',
    'robots-api',
    'graphql-validate',
    'graphql-request',
    'graphql-api',
    'redactor-api',
    'token-api',
    'mail-analyze',
    'mail-headers-api',
    'token-count',
    'redact-text',
    'har-view',
]);

const noop = () => () => {};
/** False on the server and while hydrating, true after: these pages only render in the browser. */
const useInBrowser = () =>
    useSyncExternalStore(
        noop,
        () => true,
        () => false,
    );

export function UtilityContent({ task, operation }: Props) {
    // IDs, clocks and "3 minutes ago" differ between the server and the browser: show the page's
    // skeleton until the browser takes over, rather than HTML that React would have to throw away
    const inBrowser = useInBrowser();
    const props = { task, operation };
    if (!inBrowser) return <PageSkeleton task={task} label={TASKS[task].label} />;
    if (isEverydayTask(task)) return <EverydayPage task={task} operation={operation} />;
    if (isDocumentTask(task))
        return <BusinessDocumentPage key={task} task={task} operation={operation} />;
    if (isDeveloperTask(task))
        return <DeveloperPage key={task} task={task} operation={operation} />;
    if (isPdfWorkflow(task)) return <PdfWorkflowPage key={task} task={task} />;
    if (isMediaTask(task))
        return <MediaWorkflowPage key={task} task={task} operation={operation} />;
    if (isImageWorkflow(task)) return <ImageWorkflowPage key={task} task={task} />;
    if (isLocalFilesTask(task)) return <FilesPage key={task} task={task} />;
    if (isDesignTask(task)) return <DesignPage task={task} operation={operation} />;
    if (isCsvDataTask(task)) return <CsvStudioPage task={task} operation={operation} />;
    if (task === 'sample-mock-csv' || isStatsTask(task))
        return <SimpleDataPage task={task} operation={operation} />;
    if (isPrivacyTask(task)) {
        if (task === 'image-redact' || task === 'pdf-redact') return <RedactFilePage task={task} />;
        if (task === 'keys-generate' || isRandomTask(task)) return <RandomValuesPage task={task} />;
        return <LocalFilePage task={task} />;
    }
    if (isSocialTask(task)) {
        const slug = socialSlug(task);
        return isSocialImage(slug) ? (
            <SocialImagePage slug={slug} />
        ) : (
            <SocialTextPage slug={slug} operation={operation} />
        );
    }
    switch (task) {
        case 'redact-text':
            return <Redactor operation={operation} />;
        case 'mail-read':
            return <EmailReader />;
        case 'mail-analyze':
            return <EmailHeaders operation={operation} />;
        case 'html-jsx':
        case 'svg-css':
        case 'check-crc':
        case 'check-luhn':
            return <ConverterTools {...props} />;
        case 'time-stopwatch':
            return <StopwatchPage {...props} />;
        case 'xml-inspect':
        case 'cert-details':
        case 'asn-inspect':
            return <InspectorTools {...props} />;
        case 'web-run-js':
            return <JavaScriptRunPage {...props} />;
        case 'mermaid-render':
            return <MermaidPage {...props} />;
        case 'db-diagram-edit':
            return <DbPage {...props} />;
        case 'image-metadata-clean':
        case 'video-clean':
            return <MediaPage {...props} />;
        case 'token-count':
            return <TokenCounter operation={operation} />;
        case 'text-meaning-group':
        case 'text-meaning-similar':
        case 'text-meaning-phrases':
            return <MeaningText key={task} task={task} operation={operation} />;
        case 'text-translate':
            return <TranslateText operation={operation} />;
        case 'pdf-pages':
            return <PdfPage />;
        case 'pdf-to-text':
        case 'image-to-ascii':
            return <FileTextPage task={task} />;
        case 'latex-compile':
            return <LatexPage />;
        case 'har-view':
            return <HarViewer operation={operation} />;
        case 'http-status-ref':
            return <HttpStatus {...props} />;
        case 'mime-ref':
            return <MimeTypes {...props} />;
        case 'content-type-ref':
            return <ContentTypes {...props} />;
        case 'ascii-ref':
            return <Ascii {...props} />;
        case 'id-uuid':
        case 'id-ulid':
        case 'id-nanoid':
            return <Ids {...props} />;
        case 'qr-create':
            return <QrCode {...props} />;
        case 'git-branch-name':
            return <GitBranch {...props} />;
        case 'cron-build':
            return <Cron {...props} />;
        case 'url-shorten':
            return <UrlShortener operation={operation} />;
        case 'timestamp-convert':
            return <Timestamp {...props} />;
        case 'timestamp-diff':
        case 'timestamp-add':
            return <DateCalc {...props} />;
        case 'tz-world-clock':
            return <WorldClock {...props} />;
        case 'tz-browse':
            return <TimezoneBrowser {...props} />;
        case 'unit-data':
        case 'unit-time':
        case 'unit-timezone':
            return <Units {...props} />;
        case 'css-unit-convert':
            return <CssUnits {...props} />;
        case 'number-base-convert':
            return <NumberBase {...props} />;
        case 'color-picker':
            return <ColorPicker {...props} />;
        case 'color-palette':
            return <ColorPalette {...props} />;
        case 'regex-test':
        case 'regex-escape':
            return <Regex {...props} />;
        case 'web-playground':
        case 'web-live':
            return <Playground {...props} />;
        case 'svg-optimize':
        case 'svg-preview':
            return <SvgOptimizer {...props} />;
        case 'temp-email-check':
            return <EmailChecker list="temp" operation={operation} />;
        case 'free-email-check':
            return <EmailChecker list="free" operation={operation} />;
        case 'spam-check':
        case 'spam-browse':
            return <SpamWords {...props} />;
        case 'json-api':
        case 'math-tools-api':
        case 'money-tools-api':
        case 'daily-tools-api':
        case 'barcode-api':
        case 'business-calculators-api':
        case 'business-documents-api':
        case 'design-api':
        case 'media-api':
        case 'text-bytes-api':
        case 'social-api':
        case 'stats-api':
        case 'random-values-api':
        case 'temp-email-api':
        case 'spam-api':
        case 'timestamp-api':
        case 'tz-api':
        case 'units-api':
        case 'css-unit-api':
        case 'base-api':
        case 'color-api':
        case 'status-api':
        case 'mime-api':
        case 'ctype-api':
        case 'ascii-api':
        case 'free-email-api':
        case 'request-api':
        case 'curl-api':
        case 'webhook-api':
        case 'cors-api':
        case 'dns-api':
        case 'ip-api':
        case 'headers-api':
        case 'ua-api':
        case 'rss-api':
        case 'css-api':
        case 'js-api':
        case 'html-api':
        case 'text-api':
        case 'regex-api':
        case 'ids-api':
        case 'qr-api':
        case 'branch-api':
        case 'cron-api':
        case 'short-api':
        case 'share-api':
        case 'hash-api':
        case 'phrase-api':
        case 'rsa-api':
        case 'cert-api':
        case 'password-api':
        case 'xml-api':
        case 'yaml-api':
        case 'toml-api':
        case 'env-api':
        case 'csv-api':
        case 'sql-api':
        case 'md-api':
        case 'sample-api':
        case 'b64-api':
        case 'url-api':
        case 'entity-api':
        case 'uni-api':
        case 'emoji-api':
        case 'fancy-api':
        case 'leet-api':
        case 'art-api':
        case 'chmod-api':
        case 'semver-api':
        case 'project-files-api':
        case 'docker-api':
        case 'binary-api':
        case 'lorem-api':
        case 'html-head-api':
        case 'jwt-api':
        case 'encrypt-api':
        case 'totp-api':
        case 'jq-api':
        case 'ssl-api':
        case 'whois-api':
        case 'og-api':
        case 'robots-api':
        case 'graphql-api':
        case 'redactor-api':
        case 'svg-css-api':
        case 'check-api':
        case 'asn-api':
        case 'mermaid-api':
        case 'db-diagram-api':
        case 'token-api':
        case 'mail-headers-api':
            return <ToolApiPage {...props} />;
        case 'api-request':
        case 'api-load':
            return <ApiBuilder {...props} />;
        case 'curl-convert':
        case 'curl-run':
            return <CurlPage {...props} />;
        case 'ws-test':
            return <WebSocketTester {...props} />;
        case 'webhook-inbox':
            return <WebhookInbox {...props} />;
        case 'cors-check':
            return <CorsChecker {...props} />;
        case 'dns-lookup':
            return <DnsLookup {...props} />;
        case 'ip-analyze':
        case 'ip-cidr':
            return <IpTools {...props} />;
        case 'headers-parse':
            return <HeadersPage {...props} />;
        case 'headers-security':
            return <SecurityHeaders {...props} />;
        case 'csp-build':
            return <CspBuilder {...props} />;
        case 'ua-analyze':
        case 'ua-samples':
            return <UserAgentPage {...props} />;
        case 'stun-check':
        case 'turn-check':
            return <StunTurn {...props} />;
        case 'rss-analyze':
        case 'rss-url':
            return <RssPage {...props} />;
        case 'sample-generate':
        case 'sample-library':
            return <SamplePage {...props} />;
        case 'text-share':
            return <ShareText {...props} />;
        case 'chmod-calc':
            return <Chmod {...props} />;
        case 'semver-check':
        case 'semver-sort':
            return <Semver {...props} />;
        case 'gitignore-generate':
        case 'license-generate':
            return <ProjectFiles {...props} />;
        case 'csv-from-excel':
        case 'csv-to-excel':
            return <ExcelPage {...props} />;
        case 'docker-to-compose':
        case 'compose-to-docker':
            return <DockerPage {...props} />;
        case 'msgpack-decode':
        case 'msgpack-encode':
        case 'cbor-decode':
        case 'cbor-encode':
        case 'protobuf-decode':
            return <BinaryPage {...props} />;
        case 'password-cost':
            return <HashCost {...props} />;
        case 'lorem-generate':
            return <Lorem {...props} />;
        case 'html-head-generate':
            return <HtmlHead {...props} />;
        case 'jwt-decode':
        case 'jwt-sign':
            return <JwtTool {...props} />;
        case 'aes-encrypt':
        case 'aes-decrypt':
            return <AesTool {...props} />;
        case 'totp-code':
        case 'totp-setup':
            return <TotpTool {...props} />;
        case 'jq-run':
            return <JqPage {...props} />;
        case 'ssl-check':
            return <SslCheck {...props} />;
        case 'whois-lookup':
            return <WhoisLookup {...props} />;
        case 'og-preview':
            return <OgPreview {...props} />;
        case 'robots-check':
        case 'sitemap-check':
            return <RobotsPage {...props} />;
        case 'graphql-format':
        case 'graphql-minify':
        case 'graphql-validate':
        case 'graphql-request':
            return <GraphqlPage {...props} />;
        case 'image-resize':
        case 'image-compress':
        case 'image-convert':
        case 'image-favicon':
        case 'image-palette':
        case 'image-exif':
        case 'image-edit':
        case 'qr-read':
            return <ImagePage {...props} />;
        default:
            return null;
    }
}

import type { ToolId } from '@/features/json/tasks/registry';

import { EMOJI_ENDPOINTS, UNICODE_ENDPOINTS } from './characters-endpoints';
import {
    COLOR_ENDPOINTS,
    CSS_UNITS_ENDPOINTS,
    NUMBER_BASE_ENDPOINTS,
    TIMESTAMP_ENDPOINTS,
    TIMEZONES_ENDPOINTS,
    UNITS_ENDPOINTS,
} from './convert-endpoints';
import {
    CSS_ENDPOINTS,
    HTML_ENDPOINTS,
    JS_ENDPOINTS,
    REGEX_ENDPOINTS,
    TEXT_ENDPOINTS,
} from './code-endpoints';
import { CHECKSUM_ENDPOINTS, HTML_JSX_ENDPOINT, SVG_ENDPOINTS } from './converters-endpoints';
import { CHMOD_ENDPOINTS } from './chmod-endpoints';
import { SEMVER_ENDPOINTS } from './semver-endpoints';
import { PROJECT_FILES_ENDPOINTS } from './project-files-endpoints';
import { BINARY_ENDPOINTS } from './binary-endpoints';
import { DB_DIAGRAM_ENDPOINTS, MERMAID_ENDPOINTS } from './diagram-endpoints';
import { DOCKER_ENDPOINTS } from './docker-endpoints';
import { CSV_ENDPOINTS } from './csv-endpoints';
import {
    FREE_EMAIL_ENDPOINTS,
    SPAM_WORDS_ENDPOINTS,
    TEMP_EMAIL_ENDPOINTS,
} from './email-endpoints';
import { EMAIL_HEADER_ENDPOINTS } from './email-header-endpoints';
import { BASE64_ENDPOINTS, HTML_ENTITY_ENDPOINTS, URL_ENDPOINTS } from './encode-endpoints';
import type { Endpoint } from './endpoint';
import { GRAPHQL_ENDPOINTS } from './graphql-endpoints';
import { JQ_ENDPOINTS } from './jq-endpoints';
import { ASN_ENDPOINTS, CERT_DETAILS_ENDPOINT, XML_INSPECT_ENDPOINT } from './inspector-endpoints';
import { JSON_ENDPOINTS } from './json-endpoints';
import { ENCRYPT_ENDPOINTS } from './encrypt-endpoints';
import { JWT_ENDPOINTS } from './jwt-endpoints';
import { LOREM_ENDPOINTS } from './lorem-endpoints';
import { HTML_HEAD_ENDPOINTS } from './html-head-endpoints';
import {
    OG_ENDPOINTS,
    ROBOTS_ENDPOINTS,
    SSL_ENDPOINTS,
    WHOIS_ENDPOINTS,
} from './lookups-endpoints';
import {
    API_BUILDER_ENDPOINTS,
    CORS_ENDPOINTS,
    CURL_ENDPOINTS,
    DNS_ENDPOINTS,
    HTTP_HEADERS_ENDPOINTS,
    IP_ENDPOINTS,
    RSS_ENDPOINTS,
    USER_AGENT_ENDPOINTS,
    WEBHOOK_ENDPOINTS,
} from './network-endpoints';
import { MARKDOWN_ENDPOINTS } from './markdown-endpoints';
import {
    CRON_ENDPOINTS,
    GIT_BRANCH_ENDPOINTS,
    IDS_ENDPOINTS,
    QR_ENDPOINTS,
    SHARE_ENDPOINTS,
    SHORTENER_ENDPOINTS,
} from './generators-endpoints';
import {
    ASCII_ENDPOINTS,
    CONTENT_TYPES_ENDPOINTS,
    HTTP_STATUS_ENDPOINTS,
    MIME_TYPES_ENDPOINTS,
} from './reference-endpoints';
import { SAMPLE_ENDPOINTS } from './sample-endpoints';
import {
    CERT_ENDPOINTS,
    HASH_ENDPOINTS,
    PASSPHRASE_ENDPOINTS,
    PASSWORD_ENDPOINTS,
    RSA_ENDPOINTS,
} from './security-endpoints';
import { TOKEN_ENDPOINTS } from './token-endpoints';
import { TOTP_ENDPOINTS } from './totp-endpoints';
import { REDACTOR_ENDPOINTS } from './redactor-endpoints';
import { SQL_ENDPOINTS } from './sql-endpoints';
import { ART_ENDPOINTS, FANCY_ENDPOINTS, LEET_ENDPOINTS } from './styles-endpoints';
import { XML_ENDPOINTS } from './xml-endpoints';
import { YAML_ENDPOINTS } from './yaml-endpoints';
import { TOML_ENDPOINTS } from './toml-endpoints';
import { ENV_ENDPOINTS } from './env-endpoints';
import { DESIGN_ENDPOINTS } from './design-endpoints';
import { MEDIA_ENDPOINTS } from './media-endpoints';
import { developerEndpoints } from './developer-endpoints';
import { everydayEndpoints } from './everyday-endpoints';
import { BUSINESS_ENDPOINTS } from './business-endpoints';
import { SOCIAL_ENDPOINTS } from './social-endpoints';
import { KEY_PAIR_ENDPOINT, RANDOM_VALUES_ENDPOINTS } from './random-values-endpoints';
import {
    CSV_DATA_ENDPOINTS,
    JSON_DATA_ENDPOINTS,
    MOCK_CSV_ENDPOINT,
    STATISTICS_ENDPOINTS,
} from './data-tools-endpoints';

/** Every tool with a REST API (/api/v1/tools/<tool>/<slug>) and its endpoints, in catalogue order. */
export const API_ENDPOINTS: Partial<Record<ToolId, Endpoint[]>> = {
    design: DESIGN_ENDPOINTS,
    media: MEDIA_ENDPOINTS,
    'text-bytes': developerEndpoints('text-bytes'),
    social: SOCIAL_ENDPOINTS,
    'random-values': RANDOM_VALUES_ENDPOINTS,
    json: [...JSON_ENDPOINTS, ...JSON_DATA_ENDPOINTS],
    statistics: STATISTICS_ENDPOINTS,
    checksum: CHECKSUM_ENDPOINTS,
    'svg-optimizer': SVG_ENDPOINTS,
    jq: JQ_ENDPOINTS,
    xml: [...XML_ENDPOINTS, XML_INSPECT_ENDPOINT],
    asn1: ASN_ENDPOINTS,
    yaml: YAML_ENDPOINTS,
    toml: TOML_ENDPOINTS,
    env: ENV_ENDPOINTS,
    csv: [...CSV_ENDPOINTS, ...CSV_DATA_ENDPOINTS],
    sql: [...SQL_ENDPOINTS, ...developerEndpoints('sql')],
    mermaid: MERMAID_ENDPOINTS,
    'db-diagram': DB_DIAGRAM_ENDPOINTS,
    redactor: REDACTOR_ENDPOINTS,
    'email-headers': EMAIL_HEADER_ENDPOINTS,
    'token-counter': TOKEN_ENDPOINTS,
    markdown: MARKDOWN_ENDPOINTS,
    sample: [...SAMPLE_ENDPOINTS, MOCK_CSV_ENDPOINT, ...developerEndpoints('sample')],
    base64: BASE64_ENDPOINTS,
    'url-encode': [...URL_ENDPOINTS, ...developerEndpoints('url-encode')],
    'html-entity': HTML_ENTITY_ENDPOINTS,
    unicode: UNICODE_ENDPOINTS,
    emoji: EMOJI_ENDPOINTS,
    'fancy-text': FANCY_ENDPOINTS,
    'leet-text': LEET_ENDPOINTS,
    'text-art': ART_ENDPOINTS,
    hash: HASH_ENDPOINTS,
    password: PASSWORD_ENDPOINTS,
    passphrase: PASSPHRASE_ENDPOINTS,
    'rsa-key': [...RSA_ENDPOINTS, KEY_PAIR_ENDPOINT],
    'cert-decoder': [...CERT_ENDPOINTS, CERT_DETAILS_ENDPOINT],
    jwt: JWT_ENDPOINTS,
    encrypt: ENCRYPT_ENDPOINTS,
    totp: TOTP_ENDPOINTS,
    ids: IDS_ENDPOINTS,
    'qr-code': QR_ENDPOINTS,
    'git-branch': GIT_BRANCH_ENDPOINTS,
    lorem: LOREM_ENDPOINTS,
    'html-head': HTML_HEAD_ENDPOINTS,
    cron: CRON_ENDPOINTS,
    'url-shortener': SHORTENER_ENDPOINTS,
    share: SHARE_ENDPOINTS,
    'api-builder': API_BUILDER_ENDPOINTS,
    curl: [...CURL_ENDPOINTS, ...developerEndpoints('curl')],
    webhook: WEBHOOK_ENDPOINTS,
    cors: CORS_ENDPOINTS,
    dns: DNS_ENDPOINTS,
    ssl: SSL_ENDPOINTS,
    whois: WHOIS_ENDPOINTS,
    og: OG_ENDPOINTS,
    robots: ROBOTS_ENDPOINTS,
    graphql: GRAPHQL_ENDPOINTS,
    ip: [...IP_ENDPOINTS, ...developerEndpoints('ip')],
    'http-headers': [...HTTP_HEADERS_ENDPOINTS, ...developerEndpoints('http-headers')],
    'user-agent': USER_AGENT_ENDPOINTS,
    rss: RSS_ENDPOINTS,
    regex: [...REGEX_ENDPOINTS, ...developerEndpoints('regex')],
    css: CSS_ENDPOINTS,
    javascript: JS_ENDPOINTS,
    html: [...HTML_ENDPOINTS, HTML_JSX_ENDPOINT],
    text: TEXT_ENDPOINTS,
    chmod: CHMOD_ENDPOINTS,
    semver: SEMVER_ENDPOINTS,
    'project-files': [...PROJECT_FILES_ENDPOINTS, ...developerEndpoints('project-files')],
    docker: DOCKER_ENDPOINTS,
    binary: BINARY_ENDPOINTS,
    timestamp: TIMESTAMP_ENDPOINTS,
    timezones: TIMEZONES_ENDPOINTS,
    units: [...UNITS_ENDPOINTS, ...everydayEndpoints('units')],
    'math-tools': everydayEndpoints('math-tools'),
    'money-tools': everydayEndpoints('money-tools'),
    'daily-tools': everydayEndpoints('daily-tools'),
    barcode: everydayEndpoints('barcode'),
    'business-calculators': everydayEndpoints('business-calculators'),
    'business-documents': BUSINESS_ENDPOINTS,
    'css-units': CSS_UNITS_ENDPOINTS,
    'number-base': NUMBER_BASE_ENDPOINTS,
    color: COLOR_ENDPOINTS,
    'http-status': HTTP_STATUS_ENDPOINTS,
    'mime-types': MIME_TYPES_ENDPOINTS,
    'content-types': CONTENT_TYPES_ENDPOINTS,
    'ascii-table': ASCII_ENDPOINTS,
    'temp-email': TEMP_EMAIL_ENDPOINTS,
    'free-email': FREE_EMAIL_ENDPOINTS,
    'spam-words': SPAM_WORDS_ENDPOINTS,
};

export const apiEndpoint = (tool: string, slug: string) =>
    API_ENDPOINTS[tool as ToolId]?.find((e) => e.slug === slug);

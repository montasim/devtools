import {
    ArtArrow,
    ArtCheck,
    ArtFile,
    ArtFrame,
    ArtPicture,
    ArtPill,
    ArtSheet,
    ArtText,
    INK,
} from '@/components/ui/art-parts';
import {
    ArchiveOpenScene,
    CompareScene,
    DecryptScene,
    DropFilesScene,
    DuplicatesScene,
    EncryptScene,
    ExtractScene,
    FileDownloadScene,
    FolderTreeScene,
    HashScene,
    HexGridScene,
    InspectScene,
    MagicBytesScene,
    PackScene,
    PickFilesScene,
    RenameScene,
    ReportScene,
    SizeBarsScene,
} from '@/components/ui/art-file-steps';
import {
    CaptionStripScene,
    MemeTextScene,
    ProfileCropScene,
    ResizeScene,
} from '@/components/ui/art-image-steps';
import { EMAIL_STEP_SCENES } from '@/components/ui/art-email-steps';
import { CodeArt, TableArt, TextArt } from '@/components/ui/art-docs';
import { CalcArt } from '@/components/ui/art-misc';
import { ToolArtScene } from '@/components/ui/tool-art';
import { findTool } from '@/lib/catalog';
import { toolArt, type ArtRecipe } from '@/lib/tool-art';
import {
    CopyScene,
    CountScene,
    EmojiCopyScene,
    EmojiDetailsScene,
    EmojiFilterScene,
    EmojiSearchScene,
    HashtagsScene,
    LineBreaksScene,
    PasteScene,
    SplitScene,
    TransformScene,
} from '@/components/ui/art-text-steps';

const VIEW = { w: 320, h: 196 };
const POST = { x: 118, y: 22, s: 150 };

const TEXT_TOOL_FX = [
    ['sanitize', 'clean', 'analyze', 'replace'],
    ['analyze', 'counter', 'count', 'case-switch'],
    ['cluster', 'similar', 'analyze', 'links'],
    ['extract', 'links', 'phrases', 'replace'],
    ['case-switch', 'case', 'replace', 'clean'],
    ['sort', 'lines', 'reverse', 'shuffle'],
    ['dedupe', 'duplicates', 'count', 'clean'],
    ['whitespace', 'clean', 'case', 'replace'],
    ['translate', 'cluster', 'glyph', 'links'],
    ['lorem', 'case', 'art', 'clean'],
    ['redact', 'sanitize', 'replace', 'case'],
    ['glyph', 'case', 'links', 'replace'],
] as const;

const TEXT_TOOL_LABELS: Record<string, string[]> = {
    'text-cleaner': ['messy text', 'clean rules', 'clean result', 'copy text'],
    'text-analyzer': ['text sample', 'reading stats', 'analysis', 'copy report'],
    'group-lines-by-meaning': ['line groups', 'closeness', 'clusters', 'copy groups'],
    'find-similar-lines': ['similar lines', 'match strength', 'matches', 'copy matches'],
    'key-phrase-extractor': ['source text', 'phrase score', 'key phrases', 'copy phrases'],
    translator: ['source text', 'language pair', 'translation', 'copy translation'],
    'word-counter': ['words', 'count rules', 'word totals', 'copy count'],
    'character-counter': ['characters', 'count options', 'character totals', 'copy count'],
    'reading-time': ['long text', 'reading speed', 'time estimate', 'copy estimate'],
    'remove-duplicate-lines': ['repeated lines', 'dedupe rules', 'unique lines', 'copy lines'],
    'sort-lines': ['unsorted lines', 'sort order', 'sorted lines', 'copy lines'],
    'reverse-lines': ['line order', 'reverse order', 'reversed lines', 'copy lines'],
    'remove-empty-lines': ['blank lines', 'cleanup rules', 'compact text', 'copy text'],
    'case-converter': ['mixed case', 'case choice', 'new case', 'copy text'],
    'camel-case': ['words', 'camel case', 'camelCase', 'copy text'],
    'pascal-case': ['words', 'Pascal case', 'PascalCase', 'copy text'],
    'snake-case': ['words', 'snake case', 'snake_case', 'copy text'],
    'kebab-case': ['words', 'kebab case', 'kebab-case', 'copy text'],
    'constant-case': ['words', 'constant case', 'CONSTANT_CASE', 'copy text'],
    'dot-case': ['words', 'dot case', 'dot.case', 'copy text'],
    'path-case': ['words', 'path case', 'path/case', 'copy text'],
    lowercase: ['mixed case', 'lowercase', 'lowercase', 'copy text'],
    uppercase: ['mixed case', 'uppercase', 'UPPERCASE', 'copy text'],
    'title-case': ['mixed case', 'title case', 'Title Case', 'copy text'],
    'sentence-case': ['mixed case', 'sentence case', 'Sentence case', 'copy text'],
    'slug-generator': ['title text', 'slug rules', 'my-slug', 'copy slug'],
    'line-numbers': ['plain lines', 'number format', 'numbered lines', 'copy lines'],
    'whitespace-visualizer': ['hidden spaces', 'visible marks', 'whitespace map', 'copy text'],
    'markdown-link-extractor': ['markdown links', 'link rules', 'found URLs', 'copy links'],
    'duplicate-word-finder': ['repeated words', 'duplicate rules', 'word matches', 'copy matches'],
    'repeated-phrase-finder': [
        'repeated phrases',
        'phrase length',
        'phrase matches',
        'copy matches',
    ],
    'shuffle-lines': ['line order', 'shuffle seed', 'new order', 'copy lines'],
    'trim-whitespace': ['padded text', 'trim rules', 'trimmed text', 'copy text'],
    'remove-extra-spaces': ['extra spaces', 'space rules', 'normalized text', 'copy text'],
    'strip-html-tags': ['HTML text', 'tag rules', 'plain text', 'copy text'],
    'smart-quotes-to-straight': ['curly quotes', 'quote rules', 'straight quotes', 'copy text'],
    'extract-urls': ['mixed text', 'URL rules', 'URLs found', 'copy URLs'],
    'extract-emails': ['mixed text', 'email rules', 'emails found', 'copy emails'],
    'extract-hashtags': ['social text', 'hashtag rules', 'hashtags found', 'copy hashtags'],
    'extract-mentions': ['social text', 'mention rules', 'mentions found', 'copy mentions'],
    'extract-numbers': ['mixed text', 'number rules', 'numbers found', 'copy numbers'],
    'extract-phone-numbers': ['contact text', 'phone rules', 'phone numbers', 'copy numbers'],
    'sentence-counter': ['long text', 'sentence rules', 'sentence total', 'copy count'],
    'paragraph-counter': ['long text', 'paragraph rules', 'paragraph total', 'copy count'],
    'line-counter': ['line list', 'line rules', 'line total', 'copy count'],
    'fancy-text-generator': ['plain text', 'style choice', 'fancy text', 'copy text'],
    'fancy-text-to-plain-text': ['styled text', 'decode styles', 'plain text', 'copy text'],
    'text-redactor': ['sensitive text', 'redaction rules', 'redacted text', 'copy text'],
    'leet-text': ['plain text', 'leet style', 'leet text', 'copy text'],
    'text-art': ['source text', 'art style', 'text art', 'copy art'],
    'token-counter': ['source text', 'token budget', 'token totals', 'copy report'],
    'markdown-editor': ['markdown', 'editor panes', 'rendered document', 'copy markdown'],
    'markdown-to-html': ['markdown', 'HTML options', 'HTML output', 'copy HTML'],
    'html-to-markdown': ['HTML', 'Markdown rules', 'Markdown output', 'copy Markdown'],
    'markdown-toc-generator': ['headings', 'TOC rules', 'table of contents', 'copy TOC'],
    'markdown-formatter': [
        'uneven markdown',
        'format rules',
        'formatted markdown',
        'copy markdown',
    ],
    'markdown-to-word': ['markdown', 'document options', 'Word document', 'download document'],
    'unicode-inspector': ['Unicode symbol', 'code point', 'character details', 'copy code point'],
    'encrypt-text': ['plain text', 'cipher settings', 'encrypted text', 'copy ciphertext'],
    'decrypt-text': ['ciphertext', 'decrypt settings', 'plain text', 'copy plaintext'],
    'text-diff': ['original text', 'compare options', 'changed lines', 'copy diff'],
    'markdown-diff': ['original markdown', 'compare options', 'changed blocks', 'copy diff'],
    'lorem-ipsum': ['blank page', 'length options', 'placeholder text', 'copy text'],
    'find-and-replace': ['source text', 'find and replace', 'changed text', 'copy text'],
};

const TEXT_TOOL_GROUPS: [string[], readonly string[]][] = [
    [['text-cleaner'], ['sanitize', 'clean', 'analyze', 'replace']],
    [['text-analyzer'], ['analyze', 'sentences', 'words', 'chars']],
    [['group-lines-by-meaning'], ['cluster', 'similar', 'analyze', 'links']],
    [['find-similar-lines'], ['similar', 'cluster', 'duplicates', 'links']],
    [['key-phrase-extractor'], ['phrases', 'extract', 'analyze', 'links']],
    [['translator'], ['translate', 'replace', 'glyph', 'links']],
    [['word-counter'], ['words', 'analyze', 'count', 'replace']],
    [['character-counter'], ['chars', 'analyze', 'case-switch', 'replace']],
    [['sentence-counter'], ['sentences', 'analyze', 'words', 'replace']],
    [['paragraph-counter'], ['paragraphs', 'analyze', 'lines', 'replace']],
    [['line-counter'], ['linecount', 'numbered', 'sort', 'replace']],
    [['token-counter'], ['tokens', 'analyze', 'words', 'replace']],
    [['reading-time'], ['reading', 'sentences', 'analyze', 'replace']],
    [['remove-duplicate-lines'], ['dedupe', 'duplicates', 'clean', 'replace']],
    [['duplicate-word-finder'], ['duplicate-word', 'duplicates', 'count', 'replace']],
    [['repeated-phrase-finder'], ['repeated', 'duplicate-word', 'phrases', 'replace']],
    [['sort-lines'], ['sort', 'lines', 'analyze', 'replace']],
    [['reverse-lines'], ['reverse', 'lines', 'analyze', 'replace']],
    [['shuffle-lines'], ['shuffle', 'lines', 'analyze', 'replace']],
    [['extract-urls'], ['url', 'links', 'extract', 'replace']],
    [['extract-emails'], ['email', 'extract', 'links', 'replace']],
    [['extract-hashtags'], ['hashtag', 'extract', 'phrases', 'replace']],
    [['extract-mentions'], ['mention', 'extract', 'links', 'replace']],
    [['extract-numbers'], ['number', 'extract', 'count', 'replace']],
    [['extract-phone-numbers'], ['phone', 'extract', 'links', 'replace']],
    [['markdown-link-extractor'], ['links', 'url', 'extract', 'replace']],
    [['case-converter'], ['case-switch', 'camel', 'upper', 'title']],
    [['camel-case'], ['camel', 'case-switch', 'lower', 'slug']],
    [['pascal-case'], ['pascal', 'case-switch', 'title', 'upper']],
    [['snake-case'], ['snake', 'case-switch', 'kebab', 'path']],
    [['kebab-case'], ['kebab', 'case-switch', 'snake', 'slug']],
    [['constant-case'], ['constant', 'case-switch', 'upper', 'snake']],
    [['dot-case'], ['dot', 'case-switch', 'path', 'slug']],
    [['path-case'], ['path', 'case-switch', 'dot', 'slug']],
    [['lowercase'], ['lower', 'case-switch', 'sentence', 'title']],
    [['uppercase'], ['upper', 'case-switch', 'constant', 'title']],
    [['title-case'], ['title', 'case-switch', 'sentence', 'upper']],
    [['sentence-case'], ['sentence', 'case-switch', 'lower', 'title']],
    [['slug-generator'], ['slug', 'lower', 'path', 'replace']],
    [['line-numbers'], ['numbered', 'lines', 'analyze', 'case']],
    [['whitespace-visualizer'], ['whitespace', 'clean', 'case', 'replace']],
    [['remove-empty-lines'], ['empty', 'clean', 'linecount', 'replace']],
    [['trim-whitespace'], ['trim', 'clean', 'spaces', 'replace']],
    [['remove-extra-spaces'], ['spaces', 'trim', 'clean', 'replace']],
    [['strip-html-tags'], ['strip', 'clean', 'plain', 'replace']],
    [['smart-quotes-to-straight'], ['quotes', 'plain', 'sentence', 'replace']],
    [['fancy-text-generator'], ['fancy', 'case-switch', 'plain', 'replace']],
    [['fancy-text-to-plain-text'], ['plain', 'fancy', 'quotes', 'replace']],
    [['leet-text'], ['leet', 'case-switch', 'fancy', 'replace']],
    [['text-redactor'], ['redact', 'sanitize', 'replace', 'case']],
    [['text-art'], ['art', 'case', 'replace', 'clean']],
    [['markdown-editor'], ['art', 'links', 'case', 'replace']],
    [['markdown-to-html'], ['links', 'art', 'clean', 'replace']],
    [['html-to-markdown'], ['strip', 'links', 'art', 'replace']],
    [['markdown-toc-generator'], ['numbered', 'lines', 'linecount', 'replace']],
    [['markdown-formatter'], ['clean', 'art', 'links', 'replace']],
    [['markdown-to-word'], ['art', 'links', 'replace', 'clean']],
    [['unicode-inspector'], ['glyph', 'case', 'links', 'replace']],
    [['encrypt-text'], ['redact', 'sanitize', 'replace', 'case']],
    [['decrypt-text'], ['case', 'sanitize', 'replace', 'redact']],
    [
        ['text-diff', 'markdown-diff'],
        ['diff', 'similar', 'analyze', 'replace'],
    ],
    [['lorem-ipsum'], ['lorem', 'case', 'art', 'clean']],
    [['find-and-replace'], ['replace', 'extract', 'case', 'clean']],
];

const TEXT_TOOL_VARIANTS: Record<string, string> = {
    'text-cleaner': 'sanitize',
    'text-analyzer': 'analyze',
    'group-lines-by-meaning': 'cluster',
    'find-similar-lines': 'similar',
    'key-phrase-extractor': 'phrases',
    translator: 'translate',
    'word-counter': 'words',
    'character-counter': 'chars',
    'reading-time': 'reading',
    'remove-duplicate-lines': 'dedupe',
    'sort-lines': 'sort',
    'reverse-lines': 'reverse',
    'remove-empty-lines': 'empty',
    'extract-urls': 'url',
    'extract-emails': 'email',
    'extract-hashtags': 'hashtag',
    'extract-mentions': 'mention',
    'case-converter': 'case-switch',
    'camel-case': 'camel',
    'pascal-case': 'pascal',
    'snake-case': 'snake',
    'kebab-case': 'kebab',
    'constant-case': 'constant',
    'dot-case': 'dot',
    'path-case': 'path',
    lowercase: 'lower',
    uppercase: 'upper',
    'title-case': 'title',
    'sentence-case': 'sentence',
    'slug-generator': 'slug',
    'line-numbers': 'numbered',
    'whitespace-visualizer': 'whitespace',
    'markdown-link-extractor': 'links',
    'duplicate-word-finder': 'duplicate-word',
    'repeated-phrase-finder': 'repeated',
    'shuffle-lines': 'shuffle',
    'trim-whitespace': 'trim',
    'remove-extra-spaces': 'spaces',
    'strip-html-tags': 'strip',
    'smart-quotes-to-straight': 'quotes',
    'extract-numbers': 'number',
    'extract-phone-numbers': 'phone',
    'sentence-counter': 'sentences',
    'paragraph-counter': 'paragraphs',
    'line-counter': 'linecount',
    'fancy-text-generator': 'fancy',
    'fancy-text-to-plain-text': 'plain',
    'text-redactor': 'redact',
    'leet-text': 'leet',
    'text-art': 'art',
    'token-counter': 'tokens',
    'markdown-editor': 'art',
    'markdown-to-html': 'links',
    'html-to-markdown': 'strip',
    'markdown-toc-generator': 'toc',
    'markdown-formatter': 'clean',
    'markdown-to-word': 'art',
    'unicode-inspector': 'glyph',
    'encrypt-text': 'encrypt-text',
    'decrypt-text': 'decrypt-text',
    'text-diff': 'diff',
    'markdown-diff': 'diff',
    'lorem-ipsum': 'lorem',
    'find-and-replace': 'replace',
};

function textHash(value: string) {
    return [...value].reduce((hash, char) => (hash * 31 + char.charCodeAt(0)) >>> 0, 7);
}

function textToolStage(kind: string) {
    const [, toolId, indexText] = kind.split(':');
    const index = Number(indexText) || 0;
    const labels = TEXT_TOOL_LABELS[toolId] ?? [toolId, 'settings', 'result', 'output'];
    const set =
        TEXT_TOOL_GROUPS.find(([ids]) => ids.includes(toolId))?.[1] ??
        TEXT_TOOL_FX[textHash(toolId) % TEXT_TOOL_FX.length];
    const fx = index === 0 ? (TEXT_TOOL_VARIANTS[toolId] ?? set[0]) : (set[index] ?? set[0]);
    return { fx, label: labels[index] ?? labels[0] };
}

function TextToolStage({ kind }: { kind: string }) {
    const { fx, label } = textToolStage(kind);
    return (
        <g transform="translate(58 44) scale(1.08)">
            <TextArt fx={fx} a={label} />
        </g>
    );
}

function StageWorkflowArt({ recipe, index }: { recipe: ArtRecipe; index: number }) {
    const label = (recipe.b || recipe.a || recipe.fx || recipe.scene).slice(0, 8).toUpperCase();
    if (index === 0)
        return (
            <g>
                <circle cx={22} cy={18} r={9} fill={INK.soft} stroke={INK.edge} />
                <path
                    d="M22 13 V23 M17 18 H27"
                    stroke={INK.hue}
                    strokeWidth={1.8}
                    strokeLinecap="round"
                />
                <ArtPill cx={38} cy={94} text="ADD" size={7} />
            </g>
        );
    if (index === 1)
        return (
            <g>
                <ArtSheet x={148} y={10} w={48} h={38} r={6} fill={INK.soft} lift={false} />
                {[0, 1, 2].map((row) => (
                    <g key={row}>
                        <path
                            d={`M156 ${20 + row * 10} H188`}
                            stroke={INK.line}
                            strokeWidth={2}
                            strokeLinecap="round"
                        />
                        <circle cx={164 + row * 10} cy={20 + row * 10} r={3} fill={INK.hue} />
                    </g>
                ))}
                <ArtPill cx={166} cy={94} text={label} size={6.5} />
            </g>
        );
    if (index === 2)
        return (
            <g>
                <ArtCheck cx={182} cy={18} r={9} />
                <ArtPill cx={164} cy={94} text="READY" size={7} />
            </g>
        );
    return (
        <g>
            <ArtFile x={158} y={10} w={34} h={46} label={label} tone={INK.hue} />
            <ArtArrow x1={136} y1={34} x2={156} y2={34} />
            <ArtPill cx={164} cy={94} text="SAVE" size={7} />
        </g>
    );
}

function ToolStage({ kind, uid }: { kind: string; uid: string }) {
    const [, toolId, indexText] = kind.split(':');
    const hit = findTool(toolId);
    if (!hit) return <PasteScene />;
    const recipe = toolArt(hit.tool, hit.group.id, hit.section.name);
    const index = Number(indexText) || 0;
    const marker = ['INPUT', 'SETTINGS', 'RESULT', 'OUTPUT'][index] ?? 'RESULT';
    return (
        <g transform="translate(56 40)">
            <ToolArtScene recipe={recipe} uid={`${uid}-${toolId}-${index}`} />
            <StageWorkflowArt recipe={recipe} index={index} />
            <ArtPill cx={104} cy={122} text={marker} size={7} fill={INK.mute} color={INK.ink} />
        </g>
    );
}

type DataArtKind = 'table' | 'code' | 'calc';
type DataArtRecipe = { kind: DataArtKind; fx: readonly string[]; labels: readonly string[] };

const DATA_ART_RECIPES: Record<string, DataArtRecipe> = {
    'csv-studio': {
        kind: 'table',
        fx: ['studio', 'profile', 'grid', 'chart'],
        labels: ['CSV studio', 'profile', 'grid', 'chart'],
    },
    'csv-analyzer': {
        kind: 'table',
        fx: ['profile', 'chart', 'sort', 'grid'],
        labels: ['CSV profile', 'chart', 'sort', 'grid'],
    },
    'csv-cleaner': {
        kind: 'table',
        fx: ['clean', 'missing', 'profile', 'grid'],
        labels: ['clean rows', 'missing cells', 'profile', 'clean CSV'],
    },
    'csv-charts': {
        kind: 'table',
        fx: ['chart', 'profile', 'studio', 'grid'],
        labels: ['chart', 'profile', 'CSV', 'grid'],
    },
    'chart-generator': {
        kind: 'table',
        fx: ['grid', 'chart', 'studio', 'profile'],
        labels: ['table', 'chart', 'style', 'download'],
    },
    'duplicate-row-finder': {
        kind: 'table',
        fx: ['dup', 'profile', 'validate', 'chart'],
        labels: ['duplicate rows', 'profile', 'check', 'count'],
    },
    'missing-value-analyzer': {
        kind: 'table',
        fx: ['missing', 'profile', 'chart', 'validate'],
        labels: ['missing values', 'profile', 'chart', 'check'],
    },
    'csv-column-splitter': {
        kind: 'table',
        fx: ['split', 'delimiter', 'grid', 'merge'],
        labels: ['split column', 'delimiter', 'columns', 'result'],
    },
    'csv-column-merger': {
        kind: 'table',
        fx: ['merge', 'delimiter', 'grid', 'split'],
        labels: ['merge columns', 'separator', 'columns', 'result'],
    },
    'sort-and-filter-data': {
        kind: 'table',
        fx: ['sort', 'profile', 'chart', 'grid'],
        labels: ['sort rows', 'filter', 'summary', 'result'],
    },
    'csv-validator': {
        kind: 'table',
        fx: ['validate', 'profile', 'chart', 'grid'],
        labels: ['validate CSV', 'profile', 'warnings', 'result'],
    },
    'csv-viewer': {
        kind: 'table',
        fx: ['profile', 'studio', 'grid', 'chart'],
        labels: ['CSV viewer', 'table', 'rows', 'summary'],
    },
    'csv-delimiter-converter': {
        kind: 'table',
        fx: ['delimiter', 'split', 'grid', 'profile'],
        labels: ['delimiter', 'split', 'CSV', 'result'],
    },
    'db-diagram': {
        kind: 'table',
        fx: ['diagram', 'flow', 'schema', 'generate'],
        labels: ['tables', 'relationships', 'schema', 'diagram'],
    },
    'standard-deviation': {
        kind: 'calc',
        fx: ['chart', 'metric', 'default', 'chart'],
        labels: ['spread', 'deviation', 'values', 'result'],
    },
    'percentile-calculator': {
        kind: 'calc',
        fx: ['chart', 'metric', 'default', 'chart'],
        labels: ['percentiles', 'rank', 'values', 'result'],
    },
    'excel-viewer': {
        kind: 'table',
        fx: ['grid', 'schema', 'profile', 'studio'],
        labels: ['Excel file', 'sheets', 'rows', 'CSV or Excel'],
    },
    'database-studio': {
        kind: 'table',
        fx: ['schema', 'grid', 'flow', 'generate'],
        labels: ['database', 'tables', 'SQL', 'rows'],
    },
    'combine-tables': {
        kind: 'table',
        fx: ['grid', 'flow', 'validate', 'generate'],
        labels: ['tables', 'mode', 'match', 'combined'],
    },
    'compare-tables': {
        kind: 'table',
        fx: ['grid', 'schema', 'validate', 'generate'],
        labels: ['two tables', 'key', 'changes', 'list'],
    },
    'pivot-table': {
        kind: 'table',
        fx: ['grid', 'schema', 'profile', 'generate'],
        labels: ['rows', 'mode', 'columns', 'summary'],
    },
    'parquet-viewer': {
        kind: 'table',
        fx: ['schema', 'grid', 'profile', 'studio'],
        labels: ['Parquet file', 'columns', 'rows', 'CSV or JSON'],
    },
    'csv-to-parquet': {
        kind: 'table',
        fx: ['grid', 'schema', 'profile', 'generate'],
        labels: ['CSV or JSON', 'column types', 'check', 'Parquet file'],
    },
    'csv-to-json': {
        kind: 'code',
        fx: ['generate', 'tree', 'schema', 'format'],
        labels: ['CSV', 'JSON tree', 'schema', 'JSON'],
    },
    'json-to-csv': {
        kind: 'code',
        fx: ['tree', 'generate', 'format', 'validate'],
        labels: ['JSON', 'CSV rows', 'CSV', 'check'],
    },
    'json-schema-generator': {
        kind: 'code',
        fx: ['schema', 'validate', 'tree', 'generate'],
        labels: ['data', 'schema', 'tree', 'JSON Schema'],
    },
    'tsv-to-csv': {
        kind: 'code',
        fx: ['format', 'generate', 'validate', 'tree'],
        labels: ['TSV', 'CSV', 'check', 'rows'],
    },
    'csv-to-tsv': {
        kind: 'code',
        fx: ['format', 'generate', 'validate', 'tree'],
        labels: ['CSV', 'TSV', 'check', 'rows'],
    },
    'yaml-to-json': {
        kind: 'code',
        fx: ['format', 'tree', 'diff', 'generate'],
        labels: ['YAML', 'JSON tree', 'changes', 'JSON'],
    },
    'json-minifier': {
        kind: 'code',
        fx: ['minify', 'tree', 'validate', 'generate'],
        labels: ['JSON', 'compact', 'check', 'minified'],
    },
    'json-sort-keys': {
        kind: 'code',
        fx: ['sort', 'tree', 'generate', 'validate'],
        labels: ['keys', 'tree', 'sorted JSON', 'check'],
    },
    'json-flatten': {
        kind: 'code',
        fx: ['flatten', 'tree', 'generate', 'validate'],
        labels: ['nested JSON', 'tree', 'paths', 'check'],
    },
    'json-unflatten': {
        kind: 'code',
        fx: ['unflatten', 'tree', 'generate', 'validate'],
        labels: ['paths', 'tree', 'nested JSON', 'check'],
    },
    'json-escape': {
        kind: 'code',
        fx: ['escape', 'tree', 'generate', 'validate'],
        labels: ['JSON text', 'escape', 'string', 'check'],
    },
    'json-unescape': {
        kind: 'code',
        fx: ['unescape', 'tree', 'generate', 'validate'],
        labels: ['escaped text', 'unescape', 'string', 'check'],
    },
    'json-to-typescript': {
        kind: 'code',
        fx: ['schema', 'generate', 'tree', 'format'],
        labels: ['JSON', 'TypeScript', 'types', 'source'],
    },
    'csv-to-sql-insert': {
        kind: 'code',
        fx: ['generate', 'terminal', 'format', 'validate'],
        labels: ['CSV rows', 'INSERT', 'SQL', 'check'],
    },
    'json-to-sql-insert': {
        kind: 'code',
        fx: ['generate', 'terminal', 'format', 'validate'],
        labels: ['JSON rows', 'INSERT', 'SQL', 'check'],
    },
    'json-studio': {
        kind: 'code',
        fx: ['tree', 'schema', 'query', 'generate'],
        labels: ['JSON tree', 'schema', 'query', 'JSON'],
    },
    'json-validator': {
        kind: 'code',
        fx: ['validate', 'tree', 'schema', 'diff'],
        labels: ['JSON', 'valid', 'schema', 'errors'],
    },
    'json-viewer': {
        kind: 'code',
        fx: ['tree', 'query', 'schema', 'generate'],
        labels: ['JSON tree', 'query', 'details', 'JSON'],
    },
    'toml-formatter': {
        kind: 'code',
        fx: ['format', 'tree', 'validate', 'generate'],
        labels: ['TOML', 'sections', 'check', 'formatted'],
    },
    'jsonpath-tester': {
        kind: 'code',
        fx: ['query', 'tree', 'diff', 'generate'],
        labels: ['JSON', 'JSONPath', 'matches', 'result'],
    },
    'jq-playground': {
        kind: 'code',
        fx: ['query', 'generate', 'tree', 'diff'],
        labels: ['JSON', 'jq', 'result', 'changes'],
    },
    'mock-data-generator': {
        kind: 'code',
        fx: ['generate', 'schema', 'tree', 'format'],
        labels: ['fields', 'schema', 'records', 'JSON'],
    },
    'mock-csv-generator': {
        kind: 'code',
        fx: ['generate', 'schema', 'tree', 'format'],
        labels: ['columns', 'schema', 'rows', 'CSV'],
    },
    'json-diff': {
        kind: 'code',
        fx: ['diff', 'tree', 'validate', 'generate'],
        labels: ['JSON A/B', 'changes', 'check', 'diff'],
    },
};

function DataToolStage({ kind }: { kind: string }) {
    const [, toolId, indexText] = kind.split(':');
    const index = Number(indexText) || 0;
    const recipe = DATA_ART_RECIPES[toolId] ?? {
        kind: 'code' as const,
        fx: ['format', 'tree', 'validate', 'generate'],
        labels: [toolId, 'settings', 'result', 'output'],
    };
    const fx = recipe.fx[index] ?? recipe.fx[0];
    const label = recipe.labels[index] ?? recipe.labels[0];
    return (
        <g transform="translate(58 44) scale(1.08)">
            {recipe.kind === 'table' ? (
                <TableArt fx={fx} a={label} />
            ) : recipe.kind === 'calc' ? (
                <CalcArt fx={fx} a={label} />
            ) : (
                <CodeArt fx={fx} a={label} />
            )}
        </g>
    );
}

function PostCard({ uid, children }: { uid: string; children: React.ReactNode }) {
    return (
        <g>
            <ArtSheet x={POST.x - 8} y={POST.y - 8} w={POST.s + 16} h={POST.s + 28} r={12} />
            <circle cx={POST.x + 4} cy={POST.y + POST.s + 9} r={3.5} fill={INK.hue} />
            <rect
                x={POST.x + 12}
                y={POST.y + POST.s + 7}
                width={40}
                height={4}
                rx={2}
                fill={INK.line}
            />
            <ArtFrame uid={uid} x={POST.x} y={POST.y} w={POST.s} h={POST.s} r={6} lift={false}>
                {children}
            </ArtFrame>
        </g>
    );
}

function Headline({ dark }: { dark?: boolean }) {
    const fill = dark ? INK.night : INK.white;
    return (
        <g data-move="type">
            <rect x={14} y={70} width={104} height={13} rx={3} fill={fill} />
            <rect x={14} y={89} width={78} height={13} rx={3} fill={fill} />
            <rect x={14} y={112} width={92} height={6} rx={3} fill={fill} opacity={0.75} />
        </g>
    );
}

function AddPhoto({ uid }: { uid: string }) {
    return (
        <g>
            <g data-move="deal">
                <g>
                    <ArtFile x={22} y={60} w={52} h={66} label="JPG">
                        <rect x={30} y={74} width={36} height={24} rx={3} fill={INK.soft} />
                        <circle cx={58} cy={81} r={3.5} fill={INK.amber} />
                    </ArtFile>
                </g>
            </g>
            <ArtArrow x1={80} y1={94} x2={108} y2={94} bend={10} />
            <PostCard uid={uid}>
                <rect width={POST.s} height={POST.s} fill={INK.mute} />
                <g data-move="resolve">
                    <ArtPicture uid={`${uid}-p`} w={POST.s} h={POST.s} />
                </g>
            </PostCard>
            <g data-move="travel" style={{ '--travel': '34px' } as React.CSSProperties}>
                <circle cx={78} cy={94} r={3} fill={INK.hue} />
            </g>
        </g>
    );
}

function WriteText({ uid }: { uid: string }) {
    return (
        <g>
            <PostCard uid={uid}>
                <ArtPicture uid={`${uid}-p`} w={POST.s} h={POST.s} />
                <rect width={POST.s} height={POST.s} fill={INK.night} opacity={0.38} />
                <Headline />
                <rect
                    data-move="blink"
                    x={96}
                    y={89}
                    width={2.5}
                    height={13}
                    rx={1}
                    fill={INK.white}
                />
            </PostCard>
            <g data-move="pop">
                <ArtPill cx={POST.x + POST.s - 26} cy={POST.y + 16} text="NEW" fill={INK.red} />
            </g>
            <g data-move="deal">
                <g>
                    <ArtSheet x={18} y={52} w={84} h={24} r={7} />
                    <ArtText x={28} y={64} size={9} anchor="start">
                        Headline
                    </ArtText>
                </g>
                <g>
                    <ArtSheet x={18} y={84} w={84} h={24} r={7} />
                    <ArtText x={28} y={96} size={9} anchor="start" opacity={0.55}>
                        Subtitle
                    </ArtText>
                </g>
                <g>
                    <ArtSheet x={18} y={116} w={84} h={24} r={7} />
                    <ArtText x={28} y={128} size={9} anchor="start">
                        Badge
                    </ArtText>
                </g>
            </g>
        </g>
    );
}

function StyleIt({ uid }: { uid: string }) {
    const swatches = ['#5b5bd6', '#e5484d', '#22a06b', '#f5b83d'];
    return (
        <g>
            <defs>
                <linearGradient id={`${uid}-g`} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="#5b5bd6" />
                    <stop offset="1" stopColor="#e5484d" />
                </linearGradient>
                <pattern id={`${uid}-dots`} width="12" height="12" patternUnits="userSpaceOnUse">
                    <circle cx="6" cy="6" r="1.6" fill="#ffffff" opacity="0.35" />
                </pattern>
            </defs>
            <PostCard uid={uid}>
                <rect width={POST.s} height={POST.s} fill={`url(#${uid}-g)`} />
                <rect
                    data-move="resolve"
                    width={POST.s}
                    height={POST.s}
                    fill={`url(#${uid}-dots)`}
                />
                <rect
                    data-move="pop"
                    x={8}
                    y={62}
                    width={118}
                    height={62}
                    rx={8}
                    fill={INK.white}
                    opacity={0.9}
                />
                <Headline dark />
            </PostCard>
            <g data-move="deal">
                {swatches.map((color, index) => (
                    <g key={color}>
                        <circle
                            cx={34 + (index % 2) * 30}
                            cy={58 + Math.floor(index / 2) * 30}
                            r={11}
                            fill={color}
                            stroke={INK.sheet}
                            strokeWidth={3}
                        />
                    </g>
                ))}
                <g>
                    <ArtSheet x={20} y={120} w={58} h={26} r={8} />
                    <ArtText x={49} y={133} size={12} weight={750}>
                        Aa
                    </ArtText>
                </g>
            </g>
        </g>
    );
}

function Download({ uid }: { uid: string }) {
    const files = [
        { label: 'PNG', tone: INK.hue },
        { label: 'JPEG', tone: INK.amber },
        { label: 'WEBP', tone: INK.green },
    ];
    return (
        <g>
            <g data-move="tighten">
                <ArtFrame uid={uid} x={20} y={42} w={104} h={104} r={6}>
                    <ArtPicture uid={`${uid}-p`} w={104} h={104} />
                    <rect width={104} height={104} fill={INK.night} opacity={0.3} />
                    <rect x={10} y={46} width={70} height={9} rx={2} fill={INK.white} />
                    <rect x={10} y={60} width={52} height={9} rx={2} fill={INK.white} />
                </ArtFrame>
            </g>
            <ArtArrow x1={132} y1={94} x2={160} y2={94} bend={-10} />
            <g data-move="deal">
                {files.map((file, index) => (
                    <g key={file.label}>
                        <ArtFile
                            x={170 + index * 46}
                            y={58 + (index % 2) * 10}
                            w={40}
                            h={52}
                            label={file.label}
                            tone={file.tone}
                        />
                    </g>
                ))}
            </g>
            <ArtCheck cx={292} cy={140} r={9} />
            <ArtText x={232} y={150} size={8.5} fill={INK.ink}>
                1080 × 1080
            </ArtText>
        </g>
    );
}

const SCENES: Record<string, (props: { uid: string }) => React.JSX.Element> = {
    'add-photo': AddPhoto,
    'write-text': WriteText,
    style: StyleIt,
    download: Download,
    paste: PasteScene,
    transform: TransformScene,
    copy: CopyScene,
    count: CountScene,
    'emoji-search': EmojiSearchScene,
    'emoji-filter': EmojiFilterScene,
    'emoji-details': EmojiDetailsScene,
    'emoji-copy': EmojiCopyScene,
    split: SplitScene,
    hashtags: HashtagsScene,
    'line-breaks': LineBreaksScene,
    resize: ResizeScene,
    'profile-crop': ProfileCropScene,
    'meme-text': MemeTextScene,
    'caption-strip': CaptionStripScene,
    'drop-files': DropFilesScene,
    'archive-open': ArchiveOpenScene,
    'pick-files': PickFilesScene,
    extract: ExtractScene,
    pack: PackScene,
    'size-bars': SizeBarsScene,
    rename: RenameScene,
    duplicates: DuplicatesScene,
    'folder-tree': FolderTreeScene,
    'hex-grid': HexGridScene,
    'magic-bytes': MagicBytesScene,
    compare: CompareScene,
    hash: HashScene,
    encrypt: EncryptScene,
    decrypt: DecryptScene,
    inspect: InspectScene,
    report: ReportScene,
    'file-download': FileDownloadScene,
    ...EMAIL_STEP_SCENES,
};

const STEP_SCENES = Object.keys(SCENES);
const isStepScene = (kind: string) =>
    STEP_SCENES.includes(kind) ||
    /^text-tool:[^:]+:[0-3]$/.test(kind) ||
    /^data-tool:[^:]+:[0-3]$/.test(kind) ||
    /^tool-stage:[^:]+:[0-3]$/.test(kind);

function StepArt({ kind, uid }: { kind: string; uid: string }) {
    const Scene = SCENES[kind];
    return (
        <svg
            viewBox={`0 0 ${VIEW.w} ${VIEW.h}`}
            className="h-[144px] w-auto max-w-full overflow-visible"
        >
            {Scene ? (
                <Scene uid={`${uid}-${kind}`} />
            ) : kind.startsWith('text-tool:') ? (
                <TextToolStage kind={kind} />
            ) : kind.startsWith('data-tool:') ? (
                <DataToolStage kind={kind} />
            ) : (
                <ToolStage kind={kind} uid={uid} />
            )}
        </svg>
    );
}

export { STEP_SCENES, StepArt, isStepScene };

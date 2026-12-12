import type { ChangeKind } from '../../engine';
import type { TaskOptions } from '../../tasks/options';
import type { TaskId } from '../../tasks/registry';
import { TokenList } from './token-list';
import type { ResultView } from '../../tasks/run-task';
import { useUiStore } from '@/stores/ui-store';
import { CodeView } from './code-view';
import { CardsView } from './cards-view';
import { CompareView } from './compare-view';
import { EmojiView } from './emoji-view';
import { MediaView } from './media-view';
import { UnicodeView } from './unicode-view';
import { HtmlPreview } from './html-preview';
import {
    CsvValidateView,
    InspectView,
    ValidateView,
    HtmlValidateView,
    XmlValidateView,
    JsValidateView,
} from './report-views';
import { SchemaCheckView } from './schema-check-view';
import { TableView } from './table-view';
import { TreeView } from './tree-view';

interface ResultContentProps {
    view: ResultView;
    task?: TaskId;
    options: TaskOptions;
    wrap: boolean;
    /** Workspace-only interactions; the shared page renders read-only. */
    onCheckSchema?: () => void;
    onSchemaChange?: (text: string) => void;
    compareLines?: { a: Map<string, number> | null; b: Map<string, number> | null };
    onReveal?: (lineA?: number, lineB?: number) => void;
    /** Compare: the kind of difference to show, when the caller shows the summary chips itself. */
    compareFilter?: ChangeKind | null;
}

/** Renders any task result. Used by the workspace's result pane and the shared page. */
export function ResultContent({
    view,
    task,
    options,
    wrap,
    onCheckSchema,
    onSchemaChange,
    compareLines,
    onReveal,
    compareFilter,
}: ResultContentProps) {
    // Markdown To HTML: the strip's Preview · HTML picks how the HTML shows
    const mdView = useUiStore((s) => s.mdView);
    switch (view.kind) {
        case 'code':
            if (task === 'md-to-html' && mdView === 'preview')
                return <HtmlPreview html={view.text} />;
            return (
                <CodeView
                    text={view.text}
                    language={view.language}
                    wrap={wrap || !!view.wrap}
                    numbers={!wrap}
                />
            );
        case 'validate':
            return (
                <ValidateView
                    report={view.report}
                    noun={view.noun}
                    // The schema check reads JSON, so only JSON offers it
                    onCheckSchema={view.noun ? undefined : onCheckSchema}
                />
            );
        case 'cards':
            return <CardsView cards={view.cards} layout={view.layout} empty={view.empty} />;
        case 'unicode':
            return <UnicodeView entries={view.entries} empty={view.empty} />;
        case 'emoji':
            return <EmojiView query={view.query} category={view.category} tone={view.tone} />;
        case 'media':
            return <MediaView info={view.info} code={view.code} />;
        case 'sql-diagram':
            return (
                <img
                    alt="Entity relationship diagram"
                    className="max-w-none shrink-0"
                    src={'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(view.svg)}
                />
            );
        case 'html-preview':
            return <HtmlPreview html={view.html} />;
        case 'csv-validate':
            return <CsvValidateView stats={view.stats} size={view.size} />;
        case 'html-validate':
            return <HtmlValidateView report={view.report} size={view.size} />;
        case 'xml-validate':
            return <XmlValidateView stats={view.stats} size={view.size} />;
        case 'js-validate':
            return <JsValidateView lines={view.lines} chars={view.chars} size={view.size} />;
        case 'inspect':
            return <InspectView report={view.report} />;
        case 'tree':
            return <TreeView value={view.value} />;
        case 'table':
            if (task === 'text-extract-hashtags' || task === 'text-extract-mentions')
                return (
                    <TokenList
                        items={view.rows.map((row) => String(row.Match ?? ''))}
                        label={
                            task === 'text-extract-hashtags'
                                ? 'Extracted hashtags'
                                : 'Extracted mentions'
                        }
                        empty={view.empty}
                    />
                );
            return (
                <TableView
                    cols={view.cols}
                    rows={view.rows}
                    numbered={view.numbered}
                    note={view.note}
                    empty={view.empty}
                />
            );
        case 'schema-check':
            return (
                <SchemaCheckView
                    value={view.value}
                    schemaText={options.schemaText}
                    onSchemaChange={onSchemaChange}
                />
            );
        case 'compare':
            return (
                <CompareView
                    changes={view.changes}
                    a={view.a}
                    b={view.b}
                    view={options.compare.view}
                    linesA={compareLines?.a ?? null}
                    linesB={compareLines?.b ?? null}
                    onReveal={onReveal}
                    filter={compareFilter}
                    wrap={wrap}
                    sides={view.sides}
                />
            );
    }
}

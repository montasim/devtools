import { useMemo, useState } from 'react';

import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { TextXformMain } from '@/components/page-types/text-xform-main';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { CodeBlock, CodeSurface, StatusNote } from '@/components/ui/code';
import { DiagramStage } from '@/components/ui/design';
import { ResultEmpty } from '@/components/ui/result-empty';
import { BarSpacer, InspectorSection, KeyValue, ZoomControl } from '@/components/ui/workspace';
import { useDelayed } from '@/hooks/use-delayed';
import { useOwnValues } from '@/hooks/use-own-values';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { runMessage, useToolRun } from '@/hooks/use-tool-run';
import { downloadBlob, downloadText } from '@/lib/download';
import type { Diagram } from '@/lib/mermaid';
import { useToolValuesStore } from '@/stores/tool-values';
import type { SchemaResult } from '@/tools/diagram/index';
import { toolDefinition } from '@/tools/index';
import { writeSchema, type Dialect } from '@/tools/diagram/schema';
import { drawSvg } from '@/tools/images/page-engines';

const DB = 'db-diagram';
const PNG_SIDE = 8192;

const GUIDES = {
    mermaid: {
        steps: [
            'Write or paste Mermaid in Source, or open a .mmd file',
            'The diagram redraws as you type; an error names the line to fix',
            'Set Direction for a flowchart and pick a Theme',
            'Download it as SVG, PNG at 2× or the Mermaid source',
        ],
        tip: 'every Mermaid kind works: flowchart, sequence, class, state, ER, gantt, pie, mindmap and more.',
    },
    db: {
        steps: [
            'Paste DBML, a Mermaid ER diagram or the CREATE TABLE statements of a database in Source',
            'Source auto tells them apart',
            'See the tables and references drawn, or set Show to Code to read the converted text',
            'Pick Output, and SQL dialect for SQL, then download it with the diagram as SVG or PNG',
        ],
        tip: 'many-to-many references need a table in between, so they are left out of SQL.',
    },
};

export function DesignDiagramPage({ title = 'Mermaid renderer', tasks, state }: PageTypeProps) {
    const id = useToolIdentity()?.id ?? 'mermaid-renderer';
    const db = id === DB;
    const values = useOwnValues(id);
    const set = useToolValuesStore((store) => store.set);
    const [pasted, setPasted] = useState(false);
    const typed = typeof values.text === 'string' ? values.text : '';
    const schema = useToolRun(toolDefinition(DB), db ? typed : '', values);
    const made = (schema.status === 'ready' ? schema.result : schema.previous) as
        SchemaResult | undefined;
    const source = db ? (typed && made ? made.mermaid : '') : typed;
    const look = useMemo(
        () =>
            db
                ? { theme: values.theme === 'dark' ? 'dark' : 'default', direction: 'As written' }
                : values,
        [db, values],
    );
    const drawing = useToolRun(toolDefinition('mermaid-renderer'), source, look);
    const run = db && schema.status !== 'ready' ? schema : drawing;
    const diagram = (
        drawing.status === 'ready' ? drawing.result : source ? drawing.previous : undefined
    ) as Diagram | undefined;
    const firstLoad = useDelayed(Boolean(typed) && run.status === 'work' && !diagram);
    const name = title.toLowerCase().replace(/\s+/g, '-');
    const code = db ? (made?.output ?? '') : typed;
    const extension =
        { sql: 'sql', dbml: 'dbml', json: 'json' }[String(values.output).toLowerCase()] ?? 'mmd';
    const ready = run.status === 'ready' ? diagram : undefined;
    const dialect = String(values.dialect ?? 'postgres') as Dialect;
    const saveAs = (output: string, ending: string) => ({
        label: `${{ sql: 'SQL', dbml: 'DBML', mermaid: 'Mermaid', json: 'JSON' }[output]} (.${ending})`,
        waiting: !ready,
        onSelect: ready
            ? () =>
                  downloadText(
                      `${name}.${ending}`,
                      `${db && made ? writeSchema(made.schema, output, dialect) : typed}\n`,
                  )
            : undefined,
    });
    const downloads = [
        {
            label: 'SVG (.svg)',
            waiting: !ready,
            onSelect: ready
                ? () => downloadText(`${name}.svg`, ready.svg, 'image/svg+xml')
                : undefined,
        },
        {
            label: 'PNG, 2× (.png)',
            waiting: !ready,
            onSelect: ready
                ? async () => {
                      const scale = Math.min(2, PNG_SIDE / Math.max(ready.width, ready.height));
                      const picture = await drawSvg(
                          new File([ready.svg], `${name}.svg`, { type: 'image/svg+xml' }),
                          () => ({ width: ready.width * scale, height: ready.height * scale }),
                      );
                      downloadBlob(picture.name, picture.blob);
                  }
                : undefined,
        },
        ...(db
            ? [
                  saveAs('sql', 'sql'),
                  saveAs('dbml', 'dbml'),
                  saveAs('mermaid', 'mmd'),
                  saveAs('json', 'json'),
              ]
            : [saveAs('mermaid', 'mmd')]),
    ];
    const states: ToolStates = {
        work: { title: 'Drawing the diagram', steps: [{ label: 'Lay it out', seconds: 0.8 }] },
        error: runMessage(run),
        warning: { title: 'Large diagram', detail: 'Laying it out can take a few seconds.' },
    };
    const waiting = db
        ? 'Paste DBML, Mermaid ER or CREATE TABLE statements'
        : 'Write Mermaid, such as flowchart LR and A --> B on the next line';
    const showCode = db && values.view === 'Code';
    return (
        <ToolWorkspace
            fitPercent={100}
            history={[{ label: 'Edit the source', kind: 'edit', minutesAgo: 3 }]}
            run={db ? schema : drawing}
            guide={db ? GUIDES.db : GUIDES.mermaid}
            state={
                !state || state === 'ready'
                    ? run.status === 'error'
                        ? 'error'
                        : run.status === 'work'
                          ? 'work'
                          : 'ready'
                    : state
            }
            states={states}
            title={title}
            tasks={tasks ?? [{ label: title }]}
            canUndo
            exactFormats
            mainAction={{ label: 'Download', menuLabel: 'Download options', items: downloads }}
            main={(size) => (
                <TextXformMain
                    size={size}
                    tool={{
                        input: typed.split('\n'),
                        result: code.split('\n'),
                        resultTitle: showCode ? `Code · .${extension}` : 'Diagram',
                        summary: run.summary.join(' · '),
                        loads: 'Drawing the diagram',
                    }}
                    view={{
                        shown: !typed.trim() ? (
                            <ResultEmpty title="The diagram will appear here" hint={waiting} />
                        ) : showCode ? (
                            <CodeSurface>
                                <CodeBlock lines={code.split('\n')} />
                            </CodeSurface>
                        ) : diagram ? (
                            <DiagramStage
                                svg={diagram.svg}
                                width={diagram.width}
                                height={diagram.height}
                                dark={values.theme === 'dark'}
                            />
                        ) : null,
                        copy: code,
                    }}
                    skeleton={firstLoad ? 1 : undefined}
                    fallback={{ input: [], result: [], resultTitle: 'Diagram', summary: '' }}
                    pasted={pasted}
                    onPaste={() => setPasted(true)}
                    editor={{
                        value: typed,
                        onChange: (text) => set(id, 'text', text),
                        waiting: 'The diagram will appear here',
                    }}
                />
            )}
            status={
                <>
                    <StatusNote>
                        {(db ? schema.summary : drawing.summary).join(' · ') || waiting}
                    </StatusNote>
                    <BarSpacer />
                    <ZoomControl />
                </>
            }
            inspectorLabel={db ? 'Details' : undefined}
            keepInspector={db}
            inspector={
                db && typed && made ? (
                    <InspectorSection title="Tables">
                        {made.schema.tables.map((table) => (
                            <KeyValue key={table.name} label={table.name}>
                                {`${table.columns.length} ${table.columns.length === 1 ? 'column' : 'columns'}`}
                            </KeyValue>
                        ))}
                    </InspectorSection>
                ) : undefined
            }
        />
    );
}

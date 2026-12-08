import { PaneImportButton } from '@/features/json/components/editor-panel';
import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CopyChip } from '@/features/json/components/result/cards-view';
import { ToolError } from '@/features/security/components/security-results';
import type { Operation } from '@/features/security/components/security-workspace';
import {
    Bar,
    BarSelect,
    Empty,
    Panel,
    SPLIT,
    TextPane,
} from '@/features/security/components/security-ui';
import { WorkSkeleton } from '@/features/security/components/skeletons';

import { applyEdit, type EditOp } from './db/edits';
import { toJson, toMermaid, toSvg } from './db/export';
import { autoLayout, placeMissing, splitLayout, withLayout } from './db/layout';
import { importMermaid } from './db/mermaid-import';
import { parseDbml, type DbModel } from './db/model';
import {
    exportSql,
    EXPORT_DIALECTS,
    importSql,
    IMPORT_DIALECTS,
    type ExportDialect,
    type ImportDialect,
} from './db/sql';
import { ColumnHandles, DiagramCanvas } from './diagram-canvas';
import { diagramFormat, DiagramDownload } from './diagram-download';

const imports = [
    { value: 'dbml', label: 'DBML' },
    { value: 'mermaid', label: 'Mermaid ER' },
    ...IMPORT_DIALECTS.map(({ id, label }) => ({ value: id, label: label + ' DDL' })),
] as const;

export default function DbPage({ operation }: { operation: Operation }) {
    const [source, setSource] = useState(operation.initialInput ?? '');
    const [parsed, setParsed] = useState<{ source: string; model: DbModel }>();
    const [syntax, setSyntax] = useState('');
    const [notice, setNotice] = useState('');
    const [selected, select] = useState('');
    const [relationship, selectRelationship] = useState<number>();
    const [column, selectColumn] = useState('');
    const [importMode, setImportMode] = useState<'dbml' | 'mermaid' | ImportDialect>('dbml');
    const [dialect, setDialect] = useState<ExportDialect>('postgres');
    const [importBusy, setImportBusy] = useState(false);
    const { publish } = operation;

    useEffect(() => {
        if (importMode !== 'dbml' || !source.trim()) return;
        const timer = setTimeout(() => {
            if (source.length > 300_000) {
                setSyntax('Use at most 300,000 characters of DBML.');
                return;
            }
            const next = parseDbml(splitLayout(source).schema);
            if (next.ok) {
                setSyntax('');
                setParsed({ source, model: next.model });
            } else
                setSyntax(
                    next.errors
                        .map(({ message, line }) => (line ? 'Line ' + line + ' · ' : '') + message)
                        .join('\n'),
                );
        }, 160);
        return () => clearTimeout(timer);
    }, [source, importMode]);
    useEffect(() => {
        const valid = parsed?.source === source && !syntax && importMode === 'dbml';
        publish(
            valid && source.trim()
                ? {
                      text: source,
                      title: 'Database diagram',
                      file: 'schema.dbml',
                      cards: [{ label: 'DBML', text: source }],
                  }
                : undefined,
        );
    }, [source, parsed, syntax, importMode, publish]);

    const model = source.trim() ? parsed?.model : undefined;
    const layout = model && parsed ? placeMissing(model, splitLayout(parsed.source).layout) : {};
    const editable =
        importMode === 'dbml' && !syntax && (source === parsed?.source || !source.trim());
    const table = model?.tables.find(({ id }) => id === selected);
    const field = table?.columns.find(({ name }) => name === column);
    const link = relationship === undefined ? undefined : model?.refs[relationship];
    const update = (value: string) => {
        setSource(value);
        setNotice('');
        if (!value.trim()) setSyntax('');
    };
    const edit = (action: EditOp) => {
        if (!editable) return;
        const effective = model ?? { tables: [], refs: [], enums: [], groups: [] };
        const result = applyEdit(source, effective, action);
        if (!result.ok) {
            setNotice(result.error);
            return;
        }
        const { layout: saved } = splitLayout(source);
        if (action.kind === 'rename-table' && saved[action.table]) {
            const old = effective.tables.find(({ id }) => id === action.table);
            const next = result.model.tables.find(
                ({ name, schema }) => name === action.name.trim() && schema === old?.schema,
            );
            if (next) {
                saved[next.id] = saved[action.table];
                delete saved[action.table];
                select(next.id);
            }
        }
        update(withLayout(result.text, placeMissing(result.model, saved)));
        if (result.table) select(result.table);
    };

    const convertInput = async () => {
        if (!source.trim()) return;
        if (source.length > 300_000) {
            setNotice('Use at most 300,000 characters.');
            return;
        }
        const draft = source;
        setImportBusy(true);
        try {
            const result =
                importMode === 'mermaid'
                    ? importMermaid(draft)
                    : importMode === 'dbml'
                      ? null
                      : await importSql(draft, importMode);
            if (!result) return;
            if (!result.ok) {
                setNotice(result.errors.map(({ message }) => message).join('\n'));
                return;
            }
            setImportMode('dbml');
            update(result.text);
        } catch (cause) {
            setNotice(cause instanceof Error ? cause.message : 'Could not import the schema.');
        } finally {
            setImportBusy(false);
        }
    };

    const formats =
        model && parsed
            ? [
                  diagramFormat('dbml', 'DBML', 'schema.dbml', 'text/plain', () => parsed.source),
                  diagramFormat('sql', 'SQL', 'schema.sql', 'text/plain', async () => {
                      const result = await exportSql(splitLayout(parsed.source).schema, dialect);
                      if (!result.ok)
                          throw new Error(result.errors.map(({ message }) => message).join('\n'));
                      return result.text;
                  }),
                  diagramFormat('mermaid', 'Mermaid ER', 'schema.mmd', 'text/plain', () =>
                      toMermaid(model),
                  ),
                  diagramFormat(
                      'svg',
                      'SVG',
                      'schema.svg',
                      'image/svg+xml',
                      () => toSvg(model, layout, 'light').svg,
                  ),
                  diagramFormat('json', 'JSON', 'schema.json', 'application/json', () =>
                      toJson(model, layout),
                  ),
              ]
            : [];

    return (
        <div className={SPLIT} data-enter-group>
            <TextPane
                title={importMode === 'dbml' ? 'DBML' : 'Import source'}
                text={source}
                setText={importBusy ? () => undefined : update}
                placeholder="Enter DBML or choose a source format"
                onFileDrop={(file) => {
                    if (importBusy) return;
                    if (file.size > 300_000) {
                        setNotice('Choose a file smaller than 300 KB.');
                        return;
                    }
                    void file.text().then(update, () => setNotice('Could not read the file.'));
                }}
                settings={
                    <div data-guide="db-source">
                        <BarSelect
                            label="Source"
                            disabled={importBusy}
                            value={importMode}
                            options={imports}
                            onChange={setImportMode}
                        />
                    </div>
                }
                action={
                    importMode !== 'dbml' && (
                        <PaneImportButton
                            title="Import the schema into the diagram"
                            disabled={importBusy || !source.trim()}
                            onClick={() => void convertInput()}
                        />
                    )
                }
            />
            <Panel
                fill
                title="Diagram"
                actions={
                    <div data-guide="db-export" className="flex items-center gap-2">
                        {parsed && <CopyChip text={parsed.source} what="DBML" />}
                        <DiagramDownload formats={formats} />
                    </div>
                }
                settings={
                    <>
                        <Button
                            size="sm"
                            variant="outline"
                            data-guide="db-add-table"
                            disabled={!editable}
                            onClick={() => edit({ kind: 'add-table' })}
                        >
                            Add table
                        </Button>
                        {/* Layout and SQL dialect only mean something once there are tables. */}
                        {!!model?.tables.length && (
                            <>
                                <Button
                                    size="sm"
                                    variant="outline"
                                    disabled={!editable}
                                    onClick={() => {
                                        update(withLayout(source, autoLayout(model)));
                                    }}
                                >
                                    Auto-layout
                                </Button>
                                <BarSelect
                                    label="Export SQL"
                                    hideLabel
                                    value={dialect}
                                    options={EXPORT_DIALECTS.map(({ id, label }) => ({
                                        value: id,
                                        label: 'SQL · ' + label,
                                    }))}
                                    onChange={setDialect}
                                />
                            </>
                        )}
                    </>
                }
            >
                {(notice || (source.trim() && importMode === 'dbml' && syntax)) && (
                    <div className="p-3">
                        <ToolError message={notice || syntax} />
                    </div>
                )}
                {importBusy ? (
                    <WorkSkeleton kind="report" label="Importing schema" />
                ) : model?.tables.length ? (
                    <>
                        {table && (
                            <Bar>
                                <Input
                                    key={table.id + table.name}
                                    aria-label="Table name"
                                    className="h-8 w-32"
                                    defaultValue={table.name}
                                    disabled={!editable}
                                    onBlur={(event) => {
                                        if (event.target.value !== table.name)
                                            edit({
                                                kind: 'rename-table',
                                                table: table.id,
                                                name: event.target.value,
                                            });
                                    }}
                                />
                                <BarSelect
                                    label="Column"
                                    value={field?.name ?? ''}
                                    onChange={selectColumn}
                                    options={[
                                        { value: '', label: 'Pick column' },
                                        ...table.columns.map(({ name }) => ({
                                            value: name,
                                            label: name,
                                        })),
                                    ]}
                                />
                                <Button
                                    size="sm"
                                    variant="outline"
                                    disabled={!editable}
                                    onClick={() => {
                                        let name = 'column';
                                        for (
                                            let n = 2;
                                            table.columns.some((item) => item.name === name);
                                            n++
                                        )
                                            name = 'column' + n;
                                        edit({
                                            kind: 'add-column',
                                            table: table.id,
                                            name,
                                            type: 'varchar',
                                        });
                                        selectColumn(name);
                                    }}
                                >
                                    Add column
                                </Button>
                                <Button
                                    size="sm"
                                    variant="outline"
                                    disabled={!editable}
                                    onClick={() => {
                                        if (
                                            window.confirm(
                                                'Remove this table and its relationships from the diagram?',
                                            )
                                        ) {
                                            edit({ kind: 'delete-table', table: table.id });
                                            select('');
                                        }
                                    }}
                                >
                                    Remove table
                                </Button>
                            </Bar>
                        )}
                        {table && field && (
                            <Bar>
                                <Input
                                    aria-label="Column name"
                                    key={table.id + field.name}
                                    className="h-8 w-32"
                                    defaultValue={field.name}
                                    disabled={!editable || !!field.partial}
                                    onBlur={(event) => {
                                        if (event.target.value !== field.name) {
                                            edit({
                                                kind: 'rename-column',
                                                table: table.id,
                                                column: field.name,
                                                name: event.target.value,
                                            });
                                            selectColumn(event.target.value);
                                        }
                                    }}
                                />
                                <Input
                                    aria-label="Column type"
                                    key={table.id + field.name + field.type}
                                    className="h-8 w-32"
                                    defaultValue={field.type}
                                    disabled={!editable || !!field.partial}
                                    onBlur={(event) => {
                                        if (event.target.value !== field.type)
                                            edit({
                                                kind: 'set-type',
                                                table: table.id,
                                                column: field.name,
                                                type: event.target.value,
                                            });
                                    }}
                                />
                                {(
                                    [
                                        ['pk', 'Primary key', field.pk],
                                        ['not null', 'Not null', field.notNull],
                                        ['unique', 'Unique', field.unique],
                                    ] as const
                                ).map(([flag, label, checked]) => (
                                    <label key={flag} className="flex items-center gap-1 text-xs">
                                        <input
                                            type="checkbox"
                                            checked={checked}
                                            disabled={!editable || !!field.partial}
                                            onChange={(event) =>
                                                edit({
                                                    kind: 'set-flag',
                                                    table: table.id,
                                                    column: field.name,
                                                    flag,
                                                    on: event.target.checked,
                                                })
                                            }
                                        />
                                        {label}
                                    </label>
                                ))}
                                <Button
                                    size="sm"
                                    variant="outline"
                                    disabled={!editable || !!field.partial}
                                    onClick={() => {
                                        edit({
                                            kind: 'delete-column',
                                            table: table.id,
                                            column: field.name,
                                        });
                                        selectColumn('');
                                    }}
                                >
                                    Remove column
                                </Button>
                            </Bar>
                        )}
                        {link && relationship !== undefined && (
                            <Bar>
                                <span className="text-xs">
                                    {link.from.table}.{link.from.columns.join(', ')} →{' '}
                                    {link.to.table}.{link.to.columns.join(', ')}
                                </span>
                                <Button
                                    size="sm"
                                    variant="outline"
                                    disabled={!editable || !!link.partial}
                                    onClick={() => {
                                        edit({ kind: 'delete-ref', index: relationship });
                                        selectRelationship(undefined);
                                    }}
                                >
                                    Remove relationship
                                </Button>
                            </Bar>
                        )}
                        <DiagramCanvas
                            nodes={model.tables.map((entry) => ({
                                id: entry.id,
                                customPorts: true,
                                position: layout[entry.id] ?? { x: 0, y: 0 },
                                label: (
                                    <div className="w-36">
                                        <strong className="block break-all">{entry.id}</strong>
                                        <ul className="mt-1 space-y-1 text-xs">
                                            {entry.columns.map((col) => (
                                                <li className="relative break-all" key={col.name}>
                                                    <ColumnHandles name={col.name} />
                                                    {col.pk && 'PK · '}
                                                    {col.name}{' '}
                                                    <span className="text-slate-500">
                                                        {col.type}
                                                    </span>
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                ),
                            }))}
                            edges={model.refs.map((ref, index) => ({
                                id: String(index),
                                source: ref.from.table,
                                target: ref.to.table,
                                sourceHandle: ref.from.columns[0],
                                targetHandle: ref.to.columns[0],
                                label:
                                    ref.from.columns.join(', ') + ' → ' + ref.to.columns.join(', '),
                            }))}
                            select={(id) => {
                                select(id);
                                selectColumn('');
                                selectRelationship(undefined);
                            }}
                            selectEdge={(id) => {
                                selectRelationship(Number(id));
                                select('');
                            }}
                            move={
                                editable
                                    ? (id, position) =>
                                          update(withLayout(source, { ...layout, [id]: position }))
                                    : undefined
                            }
                            connect={
                                editable
                                    ? (sourceId, targetId, from, to) => {
                                          if (!from || !to) return;
                                          edit({
                                              kind: 'add-ref',
                                              from: { table: sourceId, column: from },
                                              to: { table: targetId, column: to },
                                          });
                                      }
                                    : undefined
                            }
                        />
                    </>
                ) : (
                    <Empty task="db-diagram-edit" title="Your tables will appear here">
                        Enter DBML, import a schema or select Add table.
                    </Empty>
                )}
            </Panel>
        </div>
    );
}

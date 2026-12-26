import { useState } from 'react';

import { CodeSurface } from '@/components/ui/code';
import { DataTable, MoreRows } from '@/components/ui/data-table';
import { FindingList } from '@/components/ui/findings';
import { EditorTab, EditorTabs } from '@/components/ui/ide';
import { ResultEmpty } from '@/components/ui/result-empty';
import { t } from '@/lib/language';
import type { LinkedData } from '@/tools/dev/linked-data';

export function LinkedTablesView({ result }: { result: unknown }) {
    const { tables, notes } = result as LinkedData;
    const [name, setName] = useState('');
    const table = tables.find((one) => one.name === name) ?? tables[0];
    if (!table)
        return (
            <CodeSurface>
                <ResultEmpty title="No tables to fill" hint={notes[0]} />
            </CodeSurface>
        );
    return (
        <>
            <EditorTabs label="Tables">
                {tables.map((one) => (
                    <EditorTab
                        key={one.name}
                        active={one === table}
                        onClick={() => setName(one.name)}
                    >
                        {`${one.name} · ${one.count.toLocaleString('en')}`}
                    </EditorTab>
                ))}
            </EditorTabs>
            {notes.length ? (
                <FindingList findings={notes.map((text) => ({ level: 'Tip', text }))} />
            ) : null}
            <DataTable
                key={table.name}
                columns={table.columns}
                rows={table.sample.map((row) => row.map((cell) => cell || 'NULL'))}
                footer={
                    table.count > table.sample.length ? (
                        <MoreRows>
                            {t('{{a}} more {{b}}; a download has them all', {
                                a: (table.count - table.sample.length).toLocaleString('en'),
                                b: table.count - table.sample.length === 1 ? 'row' : 'rows',
                            })}
                        </MoreRows>
                    ) : null
                }
            />
        </>
    );
}

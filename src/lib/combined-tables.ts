import { isPrivateKey } from '@/lib/private-key';
import { useToolValuesStore } from '@/stores/tool-values';
import { TABLE_KEYS } from '@/tools/data/combine';

const ID = 'combine-tables';

export type NamedTable = { name: string; text: string };

const isNumbered = (name: string) => !name || /^Table \d+$/.test(name);

export const named = (tables: NamedTable[]) =>
    tables.map((table, at) => ({
        ...table,
        name: isNumbered(table.name) ? `Table ${at + 1}` : table.name,
    }));

export function atMostTables(count: number) {
    if (count > TABLE_KEYS.length)
        throw new Error(
            `That makes ${count} tables, and ${TABLE_KEYS.length} is the most. Remove some first.`,
        );
}

export function keepTables(given: NamedTable[]): Record<string, string> {
    const tables = named(given);
    const entries = TABLE_KEYS.map((key, at) => [key, tables[at]?.text ?? ''] as const);
    useToolValuesStore.getState().put(ID, {
        ...Object.fromEntries(
            entries.map(([key, text]) => [key, text && !isPrivateKey(text) ? text : undefined]),
        ),
        tableNames: tables.every(({ name }) => isNumbered(name))
            ? undefined
            : JSON.stringify(tables.map(({ name }) => name)),
    });
    return Object.fromEntries(entries.filter(([, text]) => isPrivateKey(text)));
}

export const startFresh = (toolId: string) => {
    if (toolId === ID) keepTables([]);
};

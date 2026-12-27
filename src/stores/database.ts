import { create } from 'zustand';

import type { DatabaseJob } from '@/lib/database.worker';
import {
    UNDO_IMPORT,
    type Cell,
    type EngineName,
    type ScriptResult,
    type TableInfo,
} from '@/tools/data/database';

type Answer = {
    tables?: TableInfo[];
    result?: ScriptResult;
    rows?: Cell[][];
    text?: string;
    missing?: string[];
    bytes?: Uint8Array;
};
type Waiting = { resolve: (answer: Answer) => void; reject: (error: Error) => void };
type Connection = { worker: Worker; waiting: Map<number, Waiting> };

export type Side = {
    tables: TableInfo[];
    result?: ScriptResult;
    busy?: string;
    problem?: string;
    note?: string;
    missing?: string[];
    runs: number;
    isUnsaved: boolean;
};

type DatabaseStore = {
    sides: Record<EngineName, Side>;
    run: (engine: EngineName, sql: string, isImport?: boolean) => Promise<ScriptResult | undefined>;
    fail: (engine: EngineName, problem: string) => void;
    open: (bytes: Uint8Array) => Promise<boolean>;
    rows: (
        engine: EngineName,
        table: TableInfo,
        start: number,
        isWhole?: boolean,
    ) => Promise<Cell[][] | undefined>;
    save: (engine: EngineName, type: 'file' | 'script') => Promise<Answer | undefined>;
    stop: (engine: EngineName) => Promise<void>;
    clear: (engine: EngineName) => void;
};

const NEW_SIDE: Side = { tables: [], runs: 0, isUnsaved: false };
const STARTING: Record<EngineName, string> = {
    SQLite: 'Starting SQLite',
    PostgreSQL: 'Starting PostgreSQL. The first time it downloads about 16 MB',
};
const BROKEN = 'The database couldn’t be loaded. Check the connection and try again.';

class Stopped extends Error {}

const connections = new Map<EngineName, Connection>();
const opened = new Map<EngineName, Uint8Array>();
const scripts = new Map<EngineName, string[]>();
const turns = new Map<EngineName, number>();
let last = 0;

function drop(engine: EngineName, reason: Error) {
    const connection = connections.get(engine);
    connections.delete(engine);
    connection?.worker.terminate();
    for (const { reject } of connection?.waiting.values() ?? []) reject(reason);
}

function ask(engine: EngineName, job: DatabaseJob) {
    const connection = connections.get(engine);
    if (!connection) return Promise.reject(new Stopped());
    const id = ++last;
    return new Promise<Answer>((resolve, reject) => {
        connection.waiting.set(id, { resolve, reject });
        connection.worker.postMessage({ ...job, id });
    });
}

async function connect(engine: EngineName) {
    const worker = new Worker(new URL('../lib/database.worker.ts', import.meta.url), {
        type: 'module',
    });
    const waiting: Connection['waiting'] = new Map();
    const connection = { worker, waiting };
    connections.set(engine, connection);
    worker.addEventListener(
        'message',
        ({ data }: MessageEvent<{ id: number; answer?: Answer; problem?: string }>) => {
            const one = waiting.get(data.id);
            waiting.delete(data.id);
            if (data.answer) one?.resolve(data.answer);
            else one?.reject(new Error(data.problem));
        },
    );
    worker.addEventListener('error', () => drop(engine, new Error(BROKEN)));
    try {
        let { tables = [] } = await ask(engine, {
            type: 'open',
            engine,
            bytes: opened.get(engine),
        });
        for (const sql of scripts.get(engine) ?? [])
            tables = (await ask(engine, { type: 'run', sql })).tables ?? tables;
        return tables;
    } catch (error) {
        if (connections.get(engine) === connection) drop(engine, new Stopped());
        throw error;
    }
}

export const useDatabaseStore = create<DatabaseStore>((set, get) => {
    const change = (engine: EngineName, part: Partial<Side>) =>
        set(({ sides }) => ({
            sides: { ...sides, [engine]: { ...sides[engine], ...part } },
        }));
    const ready = async (engine: EngineName) => {
        if (connections.has(engine)) return;
        change(engine, { busy: STARTING[engine] });
        change(engine, { tables: await connect(engine) });
    };
    const during = async <Result>(
        engine: EngineName,
        busy: string,
        work: () => Promise<Result>,
    ) => {
        if (get().sides[engine].busy) return undefined;
        const turn = (turns.get(engine) ?? 0) + 1;
        turns.set(engine, turn);
        const isLatest = () => turns.get(engine) === turn;
        change(engine, { busy, problem: undefined, note: undefined, missing: undefined });
        try {
            await ready(engine);
            change(engine, { busy });
            return await work();
        } catch (error) {
            if (!(error instanceof Stopped) && isLatest())
                change(engine, { problem: error instanceof Error ? error.message : String(error) });
            return undefined;
        } finally {
            if (isLatest()) change(engine, { busy: undefined });
        }
    };
    return {
        sides: { SQLite: NEW_SIDE, PostgreSQL: NEW_SIDE },
        fail: (engine, problem) => change(engine, { problem }),
        run: (engine, sql, isImport) =>
            during(engine, isImport ? 'Importing the rows' : 'Running', async () => {
                const { result, tables } = await ask(engine, { type: 'run', sql });
                if (!result) return undefined;
                if (isImport && result.problem) {
                    if (engine === 'SQLite') await ask(engine, { type: 'run', sql: UNDO_IMPORT });
                    throw new Error(result.problem.text);
                }
                const { runs, isUnsaved } = get().sides[engine];
                if (result.wrote) scripts.set(engine, [...(scripts.get(engine) ?? []), sql]);
                change(engine, {
                    result,
                    runs: runs + 1,
                    isUnsaved: isUnsaved || result.wrote,
                    ...(tables ? { tables } : {}),
                });
                return result;
            }),
        open: async (bytes) => {
            const { SQLite: side } = get().sides;
            const before = { bytes: opened.get('SQLite'), scripts: scripts.get('SQLite') };
            drop('SQLite', new Stopped());
            opened.set('SQLite', bytes);
            scripts.delete('SQLite');
            change('SQLite', { ...NEW_SIDE, busy: undefined, result: undefined });
            const isOpen = await during('SQLite', 'Opening the database', async () => true);
            const { problem } = get().sides.SQLite;
            if (isOpen || !problem) return Boolean(isOpen);
            opened.delete('SQLite');
            if (before.bytes) opened.set('SQLite', before.bytes);
            if (before.scripts) scripts.set('SQLite', before.scripts);
            change('SQLite', side);
            await during('SQLite', STARTING.SQLite, async () => undefined);
            change('SQLite', { problem });
            return false;
        },
        rows: async (engine, table, start, isWhole) => {
            const { name, schema, kind } = table;
            try {
                const { rows = [] } = await ask(engine, {
                    type: 'rows',
                    table: { name, schema, kind },
                    start,
                    isWhole,
                });
                return rows;
            } catch (error) {
                if (error instanceof Error && !(error instanceof Stopped))
                    change(engine, { problem: error.message });
                return undefined;
            }
        },
        save: (engine, type) =>
            during(engine, 'Saving the database', async () => {
                const answer = await ask(engine, { type });
                const { missing = [] } = answer;
                change(engine, missing.length ? { missing } : { isUnsaved: false });
                return answer;
            }),
        stop: async (engine) => {
            drop(engine, new Stopped());
            change(engine, { busy: undefined, result: undefined });
            if (await during(engine, STARTING[engine], async () => true))
                change(engine, {
                    note: 'Stopped. Your tables were made again from the file and SQL you ran before.',
                });
        },
        clear: (engine) => {
            drop(engine, new Stopped());
            opened.delete(engine);
            scripts.delete(engine);
            change(engine, {
                ...NEW_SIDE,
                busy: undefined,
                result: undefined,
                problem: undefined,
                note: undefined,
                missing: undefined,
            });
        },
    };
});

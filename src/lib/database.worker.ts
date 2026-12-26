import {
    postgresEngine,
    sqliteEngine,
    type Engine,
    type EngineName,
    type TableInfo,
} from '@/tools/data/database';

export type DatabaseJob =
    | { type: 'open'; engine: EngineName; bytes?: Uint8Array }
    | { type: 'run'; sql: string }
    | {
          type: 'rows';
          table: Pick<TableInfo, 'name' | 'schema' | 'kind'>;
          start: number;
          isWhole?: boolean;
      }
    | { type: 'script' }
    | { type: 'file' };

let engine: Engine | undefined;

async function open(name: EngineName, bytes?: Uint8Array) {
    if (name === 'SQLite') {
        const [{ default: load }, { default: wasm }] = await Promise.all([
            import('sql.js'),
            import('sql.js/dist/sql-wasm-browser.wasm?url'),
        ]);
        return sqliteEngine(await load({ locateFile: () => wasm }), bytes);
    }
    const { PGlite } = await import('@electric-sql/pglite');
    return postgresEngine(await PGlite.create());
}

async function work(job: DatabaseJob) {
    if (job.type === 'open') {
        engine = await open(job.engine, job.bytes);
        return { tables: await engine.tables() };
    }
    if (!engine) throw new Error('The database isn’t open.');
    if (job.type === 'run') {
        const result = await engine.run(job.sql);
        const tables = await engine.tables().catch(() => undefined);
        return { result, tables };
    }
    if (job.type === 'rows') return { rows: await engine.rows(job.table, job.start, job.isWhole) };
    if (job.type === 'script') return engine.script();
    return { bytes: await engine.file?.() };
}

let last: Promise<unknown> = Promise.resolve();

self.addEventListener('message', ({ data }: MessageEvent<DatabaseJob & { id: number }>) => {
    last = last.then(async () => {
        try {
            self.postMessage({ id: data.id, answer: await work(data) });
        } catch (error) {
            const problem = error instanceof Error ? error.message : String(error);
            self.postMessage({ id: data.id, problem });
        }
    });
});

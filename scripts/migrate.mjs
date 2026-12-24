import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import postgres from 'postgres';

const folder = new URL('../drizzle/', import.meta.url);

export async function migrate(address) {
    const sql = postgres(address, { max: 1, prepare: false, onnotice: () => undefined });
    try {
        const files = (await readdir(folder)).filter((name) => name.endsWith('.sql')).sort();
        for (const name of files) {
            const text = await readFile(new URL(name, folder), 'utf8');
            for (const part of text.split('--> statement-breakpoint')) await sql.unsafe(part);
        }
        return files.length;
    } finally {
        await sql.end();
    }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    if (!process.env.DATABASE_URL) throw new Error('Set DATABASE_URL to the database to update');
    console.log(`${await migrate(process.env.DATABASE_URL)} files applied`);
}

import net from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { migrate } from './migrate.mjs';

const PORT = 54329;

export const LOCAL_DATABASE = `postgres://postgres:postgres@127.0.0.1:${PORT}/postgres?max=1`;
export const LOCAL_MAIL = join(tmpdir(), 'devtools-next-mail.json');

const running = () =>
    new Promise((resolve) => {
        const socket = net.connect(PORT, '127.0.0.1');
        socket.once('connect', () => {
            socket.destroy();
            resolve(true);
        });
        socket.once('error', () => resolve(false));
    });

export async function startLocalDatabase() {
    if (await running()) return;
    const { PGlite } = await import('@electric-sql/pglite');
    const { PGLiteSocketServer } = await import('@electric-sql/pglite-socket');
    const server = new PGLiteSocketServer({
        db: await PGlite.create(),
        host: '127.0.0.1',
        port: PORT,
        maxConnections: 20,
    });
    await server.start();
    await migrate(LOCAL_DATABASE);
}

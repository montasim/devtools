/// <reference lib="webworker" />
/**
 * Times password hashing at each setting, off the main thread so the page stays responsive and
 * Stop can end it at once (the page terminates this worker). The password is a fixed dummy: the
 * time doesn't depend on it, and nothing the user typed is ever hashed here.
 */
import { argon2id, bcrypt } from 'hash-wasm';

import type { CostMessage, CostSetting } from './hash-cost';

/** After a setting takes this long, the heavier ones are skipped: they would only be slower. */
const TOO_SLOW_MS = 3000;
const PASSWORD = 'correct horse battery staple';

const post = (m: CostMessage) => (self as DedicatedWorkerGlobalScope).postMessage(m);

async function hashOnce(s: CostSetting) {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    if (s.algorithm === 'bcrypt')
        await bcrypt({ password: PASSWORD, salt, costFactor: s.cost, outputType: 'encoded' });
    else
        await argon2id({
            password: PASSWORD,
            salt,
            iterations: s.iterations,
            memorySize: s.memoryMiB * 1024,
            parallelism: 1,
            hashLength: 32,
            outputType: 'encoded',
        });
}

self.onmessage = async (e: MessageEvent<CostSetting[]>) => {
    const settings = e.data;
    try {
        // Load and compile the WebAssembly first, so the first row isn't slowed by it
        await hashOnce(
            settings[0].algorithm === 'bcrypt'
                ? { algorithm: 'bcrypt', cost: 4 }
                : { algorithm: 'argon2id', memoryMiB: 1, iterations: 1 },
        );
        let slow = false;
        for (let i = 0; i < settings.length; i++) {
            if (slow) {
                post({ kind: 'row', index: i, skipped: true });
                continue;
            }
            const start = performance.now();
            await hashOnce(settings[i]);
            const ms = Math.round(performance.now() - start);
            post({ kind: 'row', index: i, ms });
            if (ms > TOO_SLOW_MS) slow = true;
        }
        post({ kind: 'done' });
    } catch (err) {
        post({ kind: 'error', message: (err as Error).message || 'The test failed' });
    }
};

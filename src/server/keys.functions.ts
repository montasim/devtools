import { createServerFn } from '@tanstack/react-start';
import { getRequest } from '@tanstack/react-start/server';

import { callerOf } from '@/server/caller.server';
import { confirmKeyInput, requestKeyInput, revokeKeyInput } from '@/server/key-inputs';
import { confirmKey, requestKey, revokeKey } from '@/server/keys.server';
import { sharedLimit } from '@/server/shared-limit.server';

const HOUR = 60 * 60_000;

async function allow(key: string, limit: number) {
    if (!(await sharedLimit(key, limit, HOUR)).success)
        throw new Error('Too many tries. Try again in an hour.');
}

async function orSay<Value>(message: string, work: () => Promise<Value>) {
    try {
        return await work();
    } catch (problem) {
        console.error(message, problem);
        throw new Error(`${message} Try again shortly.`);
    }
}

export const askForKey = createServerFn({ method: 'POST' })
    .validator(requestKeyInput)
    .handler(async ({ data }) => {
        await allow(`${callerOf(getRequest())}:key-ask`, 5);
        await allow(`${data.email}:key-ask`, 3);
        await orSay('The email couldn’t be sent.', () => requestKey(data.name, data.email));
        return { sent: true };
    });

export const makeKey = createServerFn({ method: 'POST' })
    .validator(confirmKeyInput)
    .handler(async ({ data }) => {
        await allow(`${callerOf(getRequest())}:key-confirm`, 20);
        return orSay('The key couldn’t be made.', () => confirmKey(data));
    });

export const stopKey = createServerFn({ method: 'POST' })
    .validator(revokeKeyInput)
    .handler(async ({ data }) => {
        await allow(`${callerOf(getRequest())}:key-revoke`, 20);
        return orSay('The key couldn’t be revoked.', () => revokeKey(data));
    });

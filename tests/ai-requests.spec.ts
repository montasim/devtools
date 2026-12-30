import { expect, test } from '@playwright/test';

import { z } from 'zod';

import { splitRequest } from '../src/lib/chat-request';
import { requestValues } from '../src/lib/settings-from-words';

test('the AI workspace reads the text and the languages from a request', () => {
    expect(splitRequest('make this text to uppercase "hello there"')).toEqual({
        ask: 'make this text to uppercase',
        text: 'hello there',
    });
    expect(
        requestValues(
            {
                id: 'translator',
                options: z.object({
                    from: z.enum(['French', 'German']).default('German'),
                    to: z.enum(['French', 'German']).default('French'),
                }),
            },
            'Translate this from German into French',
        ),
    ).toEqual({ from: 'German', to: 'French' });
});

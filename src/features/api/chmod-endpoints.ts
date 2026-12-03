import { z } from 'zod';

import { explain, octalModeError, parseMode } from '@/features/utilities/chmod';

import type { Endpoint } from './endpoint';
import { asData, carrying } from './generators-endpoints';

/** The REST API of the chmod calculator: a mode in either form, written every way and explained. */
export const CHMOD_ENDPOINTS: Endpoint[] = [
    {
        slug: 'convert',
        task: 'chmod-calc',
        summary: 'Convert',
        description:
            'A file mode as digits (755, 4755) or letters (rwxr-xr-x, or as ls -l shows it), written both ways, as chmod commands, and in words.',
        input: 'text',
        inputAbout: 'The mode: 755 or rwxr-xr-x',
        output: 'text',
        options: z.object({
            file: z.string().max(200).default('file').describe('The file name in the commands'),
        }),
        run: (o, input) => {
            const mode = parseMode(input);
            if (!mode)
                throw new Error(
                    `${octalModeError(input)}, or 9 letters of r, w, x and -, like rwxr-xr-x`,
                );
            const e = explain(mode, (o.file as string).trim() || 'file');
            return carrying(e.command, 'chmod.txt', e);
        },
        shape: asData,
        example: {
            body: { input: '-rwsr-xr-x', options: { file: 'deploy.sh' } },
            result: {
                octal: '4755',
                symbolic: 'rwsr-xr-x',
                command: 'chmod 4755 deploy.sh',
                commandSymbolic: 'chmod u=rwxs,g=rx,o=rx deploy.sh',
                meaning: {
                    owner: 'read, write and run',
                    group: 'read and run',
                    others: 'read and run',
                },
                warnings: ['Setuid: the file runs with its owner’s rights. Avoid it on scripts.'],
            },
        },
    },
];

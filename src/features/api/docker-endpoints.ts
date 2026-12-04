import { z } from 'zod';

import { composeToRun, runToCompose } from '@/features/utilities/docker';

import type { Endpoint } from './endpoint';
import { asData, carrying } from './generators-endpoints';

/** The REST API of Docker run ↔ Compose: the page's own converter. */
export const DOCKER_ENDPOINTS: Endpoint[] = [
    {
        slug: 'to-compose',
        task: 'docker-to-compose',
        summary: 'docker run → Compose',
        description:
            'One or more docker run commands as a compose.yaml, a service each. Flags Compose has no key for are listed in notes, never dropped.',
        input: 'text',
        inputAbout: 'docker run commands (\\ line breaks are fine)',
        output: 'yaml',
        options: z.object({}),
        run: (_o, input) => {
            const r = runToCompose(input);
            return carrying(r.yaml, 'compose.yaml', {
                output: r.yaml,
                services: r.services,
                notes: r.notes,
            });
        },
        shape: asData,
        example: {
            body: {
                input: 'docker run -d --name web -p 8080:80 -v data:/usr/share/nginx/html \\\n  -e TZ=UTC --restart unless-stopped --rm nginx:1.27',
            },
            result: {
                output: 'services:\n  web:\n    image: nginx:1.27\n    container_name: web\n    restart: unless-stopped\n    ports:\n      - 8080:80\n    environment:\n      TZ: UTC\n    volumes:\n      - data:/usr/share/nginx/html\nvolumes:\n  data:\n',
                services: ['web'],
                notes: [
                    '--rm: Compose has no flag for it; docker compose down removes the containers.',
                ],
            },
        },
    },
    {
        slug: 'to-run',
        task: 'compose-to-docker',
        summary: 'Compose → docker run',
        description:
            'A compose file as one docker run per service. Keys docker run has no flag for (depends_on, build, deploy…) are listed in notes.',
        input: 'text',
        inputAbout: 'A compose.yaml',
        output: 'text',
        options: z.object({}),
        run: (_o, input) => {
            const r = composeToRun(input);
            return carrying(r.commands, 'docker-run.sh', {
                output: r.commands,
                services: r.services,
                notes: r.notes,
            });
        },
        shape: asData,
        example: {
            body: {
                input: 'services:\n  web:\n    image: nginx:1.27\n    ports:\n      - "8080:80"\n    depends_on:\n      - db\n  db:\n    image: postgres:16\n    environment:\n      POSTGRES_DB: shop\n',
            },
            result: {
                output: 'docker run \\\n  -d \\\n  --name web \\\n  -p 8080:80 \\\n  nginx:1.27\n\ndocker run \\\n  -d \\\n  --name db \\\n  -e POSTGRES_DB=shop \\\n  postgres:16\n',
                services: ['web', 'db'],
                notes: [
                    'web: depends_on not carried over (start the services in that order yourself).',
                ],
            },
        },
    },
];

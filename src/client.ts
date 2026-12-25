import { StartClient } from '@tanstack/react-start/client';
import { createElement, startTransition, StrictMode } from 'react';
import { hydrateRoot } from 'react-dom/client';

import { loadPageFor } from '@/components/page-types/registry';
import { loadLanguage } from '@/lib/language';

const toolId = /\/tools\/([a-z0-9-]+)\/?$/.exec(window.location.pathname)?.[1] ?? '';

void Promise.all([loadPageFor(toolId), loadLanguage()])
    .catch(() => undefined)
    .then(() =>
        startTransition(() => {
            hydrateRoot(document, createElement(StrictMode, null, createElement(StartClient)));
        }),
    );

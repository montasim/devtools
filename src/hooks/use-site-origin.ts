import { useSyncExternalStore } from 'react';

import { SITE } from '@/lib/site';

const subscribe = () => () => undefined;

export const useSiteOrigin = () =>
    useSyncExternalStore(
        subscribe,
        () => window.location.origin,
        () => SITE,
    );

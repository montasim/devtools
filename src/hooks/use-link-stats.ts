import { useEffect } from 'react';

import { linkStats } from '@/server/share.functions';
import { useSharedLinks } from '@/stores/shared-links';
import { useShortLinks } from '@/stores/short-links';

const ASKED = 100;

export function useLinkStats(live: boolean) {
    const count =
        useShortLinks((state) => state.links.length) +
        useSharedLinks((state) => state.links.length);
    useEffect(() => {
        if (!live || !count) return;
        const short = useShortLinks.getState();
        const shared = useSharedLinks.getState();
        const owned = [
            ...short.links.filter((link) => !link.ended),
            ...shared.links
                .filter((link) => !link.ended)
                .map(({ id, ownerToken }) => ({ code: id, ownerToken })),
        ]
            .slice(0, ASKED)
            .map(({ code, ownerToken }) => ({ code, ownerToken }));
        if (!owned.length) return;
        void linkStats({ data: owned })
            .then((stats) => {
                short.refresh(stats);
                shared.refresh(stats);
            })
            .catch(() => undefined);
    }, [live, count]);
}

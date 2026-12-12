import { useServerFn } from '@tanstack/react-start';
import { toast } from 'sonner';

import type { TaskId } from '@/features/json/tasks/registry';
import { until } from '@/features/library/format';
import { type LinkStat, useLinkStats } from '@/features/library/hooks/use-link-stats';
import type { OwnedLink } from '@/features/library/model';
import { useLibraryStore } from '@/stores/library-store';

import { revokeShare } from '../share.functions';

export type LinkState = 'live' | 'expired' | 'stopped';

/** Match the stored title or destination and the link's short address. */
export function matchesOwnedLink(
    { title, code, page }: Pick<OwnedLink, 'title' | 'code' | 'page'>,
    query: string,
    host: string,
): boolean {
    const text = query.toLowerCase();
    const short = text.replace(/^https?:\/\//, '');
    return (
        !text ||
        !!title?.toLowerCase().includes(text) ||
        !!page?.title.toLowerCase().includes(text) ||
        (!!short && `${host.toLowerCase()}/${code.toLowerCase()}`.includes(short))
    );
}

/** Where a link stands: the server's word when it has one, else what this browser knows. */
export function linkState(l: OwnedLink, stat?: LinkStat): LinkState {
    if (l.revoked || stat?.state === 'revoked') return 'stopped';
    if (stat?.state === 'expired' || (l.expiresAt != null && l.expiresAt <= Date.now()))
        return 'expired';
    return 'live';
}

export const stateLabel = (l: OwnedLink, state: LinkState) =>
    state === 'stopped'
        ? 'Stopped'
        : state === 'expired'
          ? 'Expired'
          : l.expiresAt == null
            ? 'Never expires'
            : `Expires ${until(l.expiresAt)}`;

/** The links you made with one task, newest first, their views, and a way to stop one. */
export function useOwnLinks(task: TaskId) {
    const revoke = useServerFn(revokeShare);
    const all = useLibraryStore((s) => s.links);
    const setLinks = useLibraryStore((s) => s.setLinks);
    const links = all.filter((l) => l.task === task).sort((a, b) => b.createdAt - a.createdAt);
    const stats = useLinkStats(links.map((l) => l.code));
    const stop = async (l: OwnedLink) => {
        try {
            await revoke({ data: { code: l.code, ownerToken: l.ownerToken } });
            setLinks((ls) =>
                ls.map((x) =>
                    x.code === l.code ? { ...x, revoked: true, endedAt: Date.now() } : x,
                ),
            );
            toast.success('That link no longer opens');
        } catch (e) {
            toast.error((e as Error).message || 'Could not stop the link');
        }
    };
    /** Drop this task's stopped and expired links from the list (they no longer open anyway). */
    const clearEnded = () =>
        setLinks((ls) =>
            ls.filter((x) => x.task !== task || linkState(x, stats?.get(x.code)) === 'live'),
        );
    return { links, stats, stop, clearEnded };
}

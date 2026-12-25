import { useState } from 'react';

import type { SharedSecrets } from '@/lib/share-secrets';
import { qrImage } from '@/lib/qr';
import { createShare, revokeShare } from '@/server/share.functions';
import type { Expiry } from '@/server/share-inputs';
import { useSharedLinks } from '@/stores/shared-links';

export type MadeLink = { url: string; code: string; ownerToken: string; qr: string; note: string };

const lasts = (expiry: Expiry) => (expiry === 'Never' ? 'never expires' : `expires in ${expiry}`);

export function useShareLink(tool: string, name: string) {
    const [made, setMade] = useState<MadeLink | null>(null);
    const [busy, setBusy] = useState(false);
    const [problem, setProblem] = useState('');
    const addLink = useSharedLinks((state) => state.add);
    const endLink = useSharedLinks((state) => state.end);

    const create = async (share: {
        title: string;
        content: string;
        options: Record<string, unknown>;
        expiry: Expiry;
        password?: string;
        secrets?: SharedSecrets;
    }) => {
        setBusy(true);
        setProblem('');
        try {
            const link = await createShare({
                data: {
                    tool,
                    title: share.title || undefined,
                    content: share.content,
                    options: share.options,
                    expiry: share.expiry,
                    password: share.password || undefined,
                    secrets: share.secrets,
                },
            });
            const qr = await qrImage(link.url);
            const note = `${share.password ? 'needs the password' : 'anyone with the link'} · ${lasts(share.expiry)}`;
            setMade({ ...link, qr, note });
            addLink({
                id: link.code,
                url: link.url,
                ownerToken: link.ownerToken,
                title: share.title || name,
                tool: name,
                password: Boolean(share.password),
                expiry: share.expiry === 'Never' ? 'Always' : share.expiry,
                views: 0,
                created: 'Today',
                ended: false,
            });
            void navigator.clipboard?.writeText(link.url).catch(() => undefined);
        } catch (error) {
            setProblem(error instanceof Error ? error.message : 'The link couldn’t be made.');
        } finally {
            setBusy(false);
        }
    };

    const stop = async () => {
        if (!made) return true;
        setBusy(true);
        try {
            await revokeShare({ data: { code: made.code, ownerToken: made.ownerToken } });
            endLink(made.code);
            setMade(null);
            return true;
        } catch (error) {
            setProblem(error instanceof Error ? error.message : 'The link couldn’t be stopped.');
            return false;
        } finally {
            setBusy(false);
        }
    };

    return { made, busy, problem, create, stop, forget: () => setMade(null) };
}

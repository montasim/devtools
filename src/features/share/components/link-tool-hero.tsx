import { LinkToolArt, PageHero } from '@/features/api/components/page-art';
import type { TaskId } from '@/features/json/tasks/registry';

export const hasLinkToolHero = (task: TaskId) => task === 'text-share' || task === 'url-shorten';

export function LinkToolHero({ task }: { task: TaskId }) {
    if (!hasLinkToolHero(task)) return null;

    const shorten = task === 'url-shorten';
    return (
        <PageHero
            title={shorten ? 'URL shortener' : 'Share text'}
            lede={
                shorten
                    ? 'Turn a long URL into a short link with a QR code and a click count.'
                    : 'Share a note, snippet or log as a read-only link with an expiry and optional password.'
            }
            art={<LinkToolArt shorten={shorten} />}
            className="mx-(--page-gutter) mt-(--page-gutter) mb-0 shrink-0"
        />
    );
}

import { t } from '@/lib/language';
import { SITE } from '@/lib/site';

const NAME = 'DevTools';
const ABOUT =
    'Free tools for data, text, images, PDFs, media, design and code. Most run in your browser.';

export function pageHead(title: string, path?: string, description = ABOUT) {
    const full =
        title === NAME
            ? `${NAME} · ${t('Small jobs, done in your browser')}`
            : `${t(title)} · ${NAME}`;
    return {
        meta: [
            { title: full },
            { name: 'description', content: t(description) },
            { property: 'og:title', content: full },
            { property: 'og:description', content: t(description) },
            { property: 'og:site_name', content: NAME },
            { property: 'og:type', content: 'website' },
            { name: 'twitter:card', content: 'summary' },
            ...(path === undefined
                ? [{ name: 'robots', content: 'noindex' }]
                : [{ property: 'og:url', content: SITE + path }]),
        ],
        links: path === undefined ? [] : [{ rel: 'canonical', href: SITE + path }],
    };
}

console.assert(
    pageHead('JSON diff', '/x').meta.some(
        (one) => 'title' in one && one.title === 'JSON diff · DevTools',
    ) && pageHead('Library').meta.some((one) => 'name' in one && one.content === 'noindex'),
    'a page without a public address stays out of search',
);

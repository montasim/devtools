import { createFileRoute } from '@tanstack/react-router';

import {
    CONTACT_ICON_KEYS,
    CONTACT_ICON_STYLES,
    ICON_VERSIONS,
    SOCIAL_ICON_KEYS,
    SOCIAL_ICON_STYLES,
    isContactIcon,
    type IconKey,
    type IconStyle,
} from '@/lib/signature/icons';
import { renderIcon } from '@/server/signature-icon.server';

const KEYS: readonly string[] = [...CONTACT_ICON_KEYS, ...SOCIAL_ICON_KEYS];

const notFound = () =>
    new Response('Not found', { status: 404, headers: { 'Content-Type': 'text/plain' } });

export const Route = createFileRoute('/api/icon/$version/$style/$color/$file')({
    server: {
        handlers: {
            GET: ({ params }) => {
                const name = /^([a-z]+)\.png$/.exec(params.file)?.[1] ?? '';
                if (!KEYS.includes(name)) return notFound();
                if (!(ICON_VERSIONS as readonly string[]).includes(params.version))
                    return notFound();
                const key = name as IconKey;
                const styles = isContactIcon(key) ? CONTACT_ICON_STYLES : SOCIAL_ICON_STYLES;
                if (!Object.hasOwn(styles, params.style)) return notFound();
                const brand = params.style === 'brand';
                if (brand ? params.color !== 'brand' : !/^[0-9a-f]{6}$/.test(params.color))
                    return notFound();
                const png = renderIcon(
                    key,
                    params.style as IconStyle,
                    brand ? '#000000' : `#${params.color}`,
                    { plate: params.version !== 'v1' },
                );
                return new Response(new Uint8Array(png), {
                    headers: {
                        'Content-Type': 'image/png',
                        'Cache-Control': 'public, max-age=31536000, s-maxage=31536000, immutable',
                        'Access-Control-Allow-Origin': '*',
                    },
                });
            },
        },
    },
});

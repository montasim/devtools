import { lazy } from 'react';

import type { ChatViews } from './types';

/** Chat result views for the network tools: `task: lazy(() => import(…))`, a component that the page uses too. */
export const VIEWS: ChatViews = {
    'whois-lookup': lazy(() =>
        import('@/features/network/components/whois').then((m) => ({ default: m.WhoisChatView })),
    ),
    'dns-lookup': lazy(() =>
        import('@/features/network/components/dns').then((m) => ({ default: m.DnsChatView })),
    ),
    'ssl-check': lazy(() =>
        import('@/features/network/components/ssl').then((m) => ({ default: m.SslChatView })),
    ),
    'og-preview': lazy(() =>
        import('@/features/network/components/og-preview').then((m) => ({
            default: m.OgChatView,
        })),
    ),
    'cors-check': lazy(() =>
        import('@/features/network/components/cors').then((m) => ({ default: m.CorsChatView })),
    ),
    'headers-security': lazy(() =>
        import('@/features/network/components/security-headers').then((m) => ({
            default: m.SecurityHeadersChatView,
        })),
    ),
    'headers-parse': lazy(() =>
        import('@/features/network/components/headers-page').then((m) => ({
            default: m.HeadersChatView,
        })),
    ),
    'robots-check': lazy(() =>
        import('@/features/network/components/robots').then((m) => ({
            default: m.RobotsChatView,
        })),
    ),
    'sitemap-check': lazy(() =>
        import('@/features/network/components/robots').then((m) => ({
            default: m.SitemapChatView,
        })),
    ),
    'rss-analyze': lazy(() =>
        import('@/features/network/components/rss').then((m) => ({ default: m.RssChatView })),
    ),
    'rss-url': lazy(() =>
        import('@/features/network/components/rss').then((m) => ({ default: m.RssChatView })),
    ),
    'ua-analyze': lazy(() =>
        import('@/features/network/components/user-agent').then((m) => ({
            default: m.UaChatView,
        })),
    ),
};

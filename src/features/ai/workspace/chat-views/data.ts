import { lazy } from 'react';

import type { SocialTextSlug } from '@/features/social/specs';

import type { ChatViews } from './types';

const csv = lazy(() => import('@/features/data-tools/csv-result'));
const decoded = lazy(() => import('@/features/utilities/components/binary-view'));
const encoded = lazy(() =>
    import('@/features/utilities/components/binary-view').then((m) => ({
        default: m.EncodeChatView,
    })),
);
const social = (slug: SocialTextSlug) =>
    lazy(() =>
        import('@/features/social/social-result').then((m) => ({
            default: m.socialChatView(slug),
        })),
    );
const stats = lazy(() => import('@/features/data-tools/simple-data-result'));
const utility = lazy(() => import('@/features/everyday/utility-output'));

/** Chat result views for the data tools: `task: lazy(() => import(…))`, a component that the page uses too. */
export const VIEWS: ChatViews = {
    'csv-studio': csv,
    'csv-analyze': csv,
    'csv-charts': csv,
    'csv-missing': csv,
    'csv-duplicates': csv,
    'csv-clean': csv,
    'csv-split': csv,
    'csv-merge': csv,
    'csv-sort-filter': csv,
    'csv-from-tsv': csv,
    'csv-to-tsv': csv,
    'utility-revenue': utility,
    'utility-compound': utility,
    'utility-sip': utility,
    'utility-loan': utility,
    'utility-emi': utility,
    'utility-mortgage': utility,
    'utility-running-pace': utility,
    'utility-random-color': utility,
    'cron-build': lazy(() => import('@/features/utilities/components/cron-view')),
    'chmod-calc': lazy(() => import('@/features/utilities/components/chmod-view')),
    'semver-check': lazy(() => import('@/features/utilities/components/semver-view')),
    'regex-test': lazy(() => import('@/features/utilities/components/regex-view')),
    'csv-to-excel': lazy(() => import('@/features/utilities/components/excel-view')),
    'csv-from-excel': lazy(() =>
        import('@/features/utilities/components/excel-view').then((m) => ({
            default: m.FromExcelChatView,
        })),
    ),
    'msgpack-decode': decoded,
    'cbor-decode': decoded,
    'protobuf-decode': decoded,
    'msgpack-encode': encoded,
    'cbor-encode': encoded,
    'mail-analyze': lazy(() => import('@/features/email/components/email-header-view')),
    'social-character-counter': social('character-counter'),
    'social-thread': social('thread'),
    'social-url-cleaner': social('url-cleaner'),
    'mermaid-render': lazy(() => import('@/features/diagrams/diagram-chat-views')),
    'db-diagram-edit': lazy(() =>
        import('@/features/diagrams/diagram-chat-views').then((m) => ({
            default: m.DbDiagramChatView,
        })),
    ),
    'stats-summary': stats,
    'stats-deviation': stats,
    'stats-percentile': stats,
    'sample-mock-csv': lazy(() =>
        import('@/features/data-tools/simple-data-result').then((m) => ({
            default: m.MockChatView,
        })),
    ),
    'git-branch-name': lazy(() => import('@/features/utilities/components/git-branch-view')),
    'token-count': lazy(() => import('@/features/utilities/components/token-view')),
    'graphql-validate': lazy(() => import('@/features/graphql/graphql-problems')),
};

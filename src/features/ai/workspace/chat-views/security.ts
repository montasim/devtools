import { lazy } from 'react';

import { DOCUMENT_TASKS } from '@/features/business/specs';
import { MEDIA_GENERATORS } from '@/features/media/media-workflows';

import type { ChatViews } from './types';

const strength = lazy(() => import('@/features/security/components/strength-result'));
const samples = lazy(() => import('@/features/security/components/sample-tiles'));
const document = lazy(() => import('@/features/business/document-preview'));
const audio = lazy(() => import('@/features/media/media-preview'));

/** Chat result views for the security tools: `task: lazy(() => import(…))`, a component that the page uses too. */
export const VIEWS: ChatViews = {
    'password-strength': strength,
    'password-samples': samples,
    'passphrase-samples': samples,
    'jwt-decode': lazy(() =>
        import('@/features/security/components/jwt-tool').then((m) => ({ default: m.JwtChatView })),
    ),
    'cert-decode': lazy(() =>
        import('@/features/security/components/certificate-tool').then((m) => ({
            default: m.CertificateChatView,
        })),
    ),
    // Business documents: the page's printable preview
    ...Object.fromEntries(DOCUMENT_TASKS.map((task) => [task, document])),
    // Audio generators: the page's player
    ...Object.fromEntries(MEDIA_GENERATORS.map((slug) => [`media-workflow-${slug}`, audio])),
};

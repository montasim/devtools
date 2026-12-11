import { lazy } from 'react';

import { DESIGN_SLUGS, DESIGN_SPECS, type DesignTaskId } from '@/features/design/specs';

import type { ChatViews } from './types';

// Every design task with an API shares the page's result view (preview, swatches, styled sample, rows)
const DesignResult = lazy(() => import('@/features/design/design-result'));

/** Chat result views for the design tools: `task: lazy(() => import(…))`, a component that the page uses too. */
export const VIEWS: ChatViews = Object.fromEntries(
    DESIGN_SLUGS.filter((slug) => !DESIGN_SPECS[slug].local || DESIGN_SPECS[slug].hasApi).map(
        (slug) => [('design-' + slug) as DesignTaskId, DesignResult],
    ),
);

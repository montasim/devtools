import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

import type { LegalTone } from '../types';

/** Callout inside legal prose (`.legal-box`), optionally tinted. */
export function LegalBox({ tone, children }: { tone?: LegalTone; children: ReactNode }) {
    return <div className={cn('legal-box', tone && `tone-${tone}`)}>{children}</div>;
}

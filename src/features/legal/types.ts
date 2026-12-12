import type { ReactNode } from 'react';

/** Callout colours from the prototype (`.legal-box.tone-*`). `warn` is tagged in the markup but has no styles of its own. */
export type LegalTone = 'ok' | 'info' | 'warn';

export interface LegalSectionData {
    /** Anchor id, also the "On this page" target. */
    id: string;
    title: string;
    /** One-line summary under the heading. */
    summary: string;
    /** Prose rendered inside `.legal` (plain tags: p, h3, ul, strong, a, LegalBox). */
    body: ReactNode;
}

export interface LegalDocument {
    /** Which document: the Privacy | Terms switch and its address. */
    kind: 'privacy' | 'terms';
    title: string;
    /** Intro under the title; also the page's meta description. */
    description: string;
    lastUpdated: string;
    sections: LegalSectionData[];
    /** The plain-language summary first: each point links to its section. */
    glance?: { title: string; text: string; section: string }[];
    /** What changed since the last version (What changed, in the header). */
    changes?: string[];
}

/*
 * The user agents the User agent page lists (and its REST API searches): the common ones by name,
 * then every one in the old tool's list, each read and grouped.
 */
import rawAgents from '@legacy/user-agent/data/userAgents.json';

import { COMMON_USER_AGENTS, readUserAgent, type UserAgent } from './ua';

export const SAMPLE_GROUPS = [
    'Current browsers',
    'Desktop',
    'Phones and tablets',
    'Bots and crawlers',
] as const;

export interface Sample {
    ua: string;
    label: string;
    group: string;
    browser: string;
    system: string;
    device: UserAgent['device'];
}
export const SAMPLES: Sample[] = (() => {
    const seen = new Set<string>();
    const out: Sample[] = [];
    const add = (ua: string, label?: string) => {
        if (seen.has(ua)) return;
        seen.add(ua);
        const u = readUserAgent(ua);
        out.push({
            ua,
            browser: `${u.browser} ${u.version.split('.')[0]}`.trim(),
            system: [u.os, u.osVersion].filter(Boolean).join(' ') || '–',
            device: u.device,
            label:
                label ??
                [
                    `${u.browser} ${u.version.split('.')[0]}`.trim(),
                    [u.os, u.osVersion].filter(Boolean).join(' '),
                    u.device,
                ]
                    .filter(Boolean)
                    .join(' · '),
            group: label
                ? 'Current browsers'
                : u.device === 'Bot'
                  ? 'Bots and crawlers'
                  : u.device === 'Desktop'
                    ? 'Desktop'
                    : 'Phones and tablets',
        });
    };
    for (const c of COMMON_USER_AGENTS) add(c.ua, c.label);
    for (const ua of rawAgents as string[]) add(ua);
    return out;
})();

export const sampleMatches = (s: Sample, q: string) =>
    s.ua.toLowerCase().includes(q) || s.label.toLowerCase().includes(q);

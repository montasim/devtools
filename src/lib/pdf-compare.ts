export const COMPARE_PAGES = [
    { heading: 'Service agreement', changed: 0 },
    { heading: '2. Services', changed: 2.4 },
    { heading: '3. Payment', changed: 6.1 },
    { heading: '4. Term and notice', changed: 0 },
    { heading: '5. Liability', changed: 0.3 },
    { heading: '6. Data', changed: 0 },
    { heading: '7. Signatures', changed: 1.2 },
    { heading: 'Schedule A', changed: 0 },
];

export function comparePage(value: unknown, max = COMPARE_PAGES.length) {
    const page = Math.round(Number(value));
    return Number.isFinite(page) ? Math.min(max, Math.max(1, page)) : 1;
}

export function compareSummary(page: number) {
    const changed = COMPARE_PAGES[page - 1]?.changed ?? 0;
    return changed ? `${changed}% of pixels changed` : 'No change on this page';
}

export const CHANGED_PAGES = COMPARE_PAGES.filter((page) => page.changed > 0).length;

console.assert(comparePage('12') === 8 && comparePage('x') === 1, 'page is clamped');
console.assert(comparePage('12', 20) === 12, 'page is clamped to the real page count');
console.assert(compareSummary(3) === '6.1% of pixels changed', 'summary');

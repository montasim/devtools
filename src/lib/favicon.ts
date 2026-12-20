const DEFAULT_ACCENT = '#21804f';

export function faviconFrame(accent: string, cursor: boolean) {
    const colour = /^#[0-9a-f]{6}$/i.test(accent.trim()) ? accent.trim() : DEFAULT_ACCENT;
    const line =
        '<path d="M17.5 21.5H23" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>';
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="${colour}"/><path d="m9 10.5 5.5 5.5L9 21.5" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>${cursor ? line : ''}</svg>`;
    return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

console.assert(
    decodeURIComponent(faviconFrame('#123abc', true)).includes('fill="#123abc"') &&
        decodeURIComponent(faviconFrame('', true)).includes(DEFAULT_ACCENT) &&
        decodeURIComponent(faviconFrame('red;"/><script', true)).includes(DEFAULT_ACCENT) &&
        decodeURIComponent(faviconFrame('#123abc', true)).includes('M17.5 21.5H23') &&
        !decodeURIComponent(faviconFrame('#123abc', false)).includes('M17.5 21.5H23'),
    'favicon frames take the accent colour and show or hide the cursor',
);

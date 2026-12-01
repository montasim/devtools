import type { TaskId } from '../../tasks/registry';
import { artCards, base64Encode, fancyCards } from './index';

/** A small SVG (the app's mark) as a data: URL: previews crisply and shows the file round trip. */
const SAMPLE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#16a34a"/><path d="M20 22l12 10-12 10" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M34 44h12" stroke="#fff" stroke-width="5" stroke-linecap="round"/></svg>`;
const SVG_DATA_URL = `data:image/svg+xml;base64,${base64Encode(SAMPLE_SVG)}`;

/** The Sample button's text for each Encode & decode task. */
export const ENCODE_SAMPLES: Partial<Record<TaskId, () => string>> = {
    'b64-encode': () => 'Hello, world! Ünïcödé works too ✓',
    'b64-decode': () => base64Encode('Hello, world! Ünïcödé works too ✓'),
    'b64-from-file': () => SVG_DATA_URL,
    'b64-to-file': () => SVG_DATA_URL,
    'url-encode': () => 'name=Tom & Jerry&city=Zürich/Bern',
    'url-decode': () => 'name%3DTom%20%26%20Jerry%26city%3DZ%C3%BCrich%2FBern',
    'html-encode': () => '<p class="note">Tom & Jerry © 2026 — “fair use”</p>',
    'html-decode': () =>
        '&lt;p class=&quot;note&quot;&gt;Tom &amp; Jerry &copy; 2026 &mdash; &#8220;fair use&#8221;&lt;/p&gt;',
    'uni-lookup': () => 'arrow',
    'uni-inspect': () => 'Héllo → wörld ✓ 🙂',
    'emoji-browse': () => 'heart',
    'fancy-generate': () => 'Hello world',
    'fancy-decode': () => fancyCards('Hello world').find((c) => c.id === 'bold')?.text ?? '',
    'fancy-chars': () => 'bold',
    'leet-encode': () => 'Hello world',
    'leet-decode': () => 'H3ll0 w0rld',
    'leet-chars': () => 'basic',
    'art-generate': () => 'Hi!',
    'art-decode': () => artCards('Hello').find((c) => c.group === 'Text Box')?.text ?? '',
    'art-styles': () => 'banner',
};

/**
 * Which kind of answer a request gets (docs/ai-request-understanding-plan.md, stage 1), from its
 * best scores: the closest task that can run here, the next one, the closest task that works only
 * on its own page, and the closest example of something DevTools doesn't do.
 */
export type Answer =
    /** One task is clearly the best: proposed, ready to run. */
    | 'match'
    /** A few are close, or the best isn't close enough: pick one. */
    | 'choose'
    /** A task that works on its own page (video trim, photo editor): open it there. */
    | 'page'
    /** Nothing in DevTools does it (translate, write an email). */
    | 'not-offered'
    /** Nothing is close. */
    | 'unknown';

export interface Evidence {
    tool: number;
    second: number;
    page: number;
    none: number;
}

export interface Cutoffs {
    /** The best tool's score for it to be proposed… */
    fits: number;
    /** …and its lead over the next one; below it, "choose". */
    gap: number;
    /** Below this the closest tools aren't worth showing. */
    low: number;
    /** How far the page task or "not offered" must be ahead of the best tool. */
    pageGap: number;
    noneGap: number;
    /** The least score "not offered" needs. */
    none: number;
}

export function decide(e: Evidence, c: Cutoffs): Answer {
    if (e.none >= c.none && e.none > e.tool + c.noneGap) return 'not-offered';
    if (e.page >= c.fits && e.page > e.tool + c.pageGap) return 'page';
    if (e.tool >= c.fits) return e.tool - e.second >= c.gap ? 'match' : 'choose';
    return e.tool >= c.low ? 'choose' : 'unknown';
}

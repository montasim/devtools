export const SOCIAL_STAGE =
    'grid justify-items-center gap-3 border-b border-slate-200 bg-slate-50 p-4 text-center dark:border-white/10 dark:bg-white/5';

export const SOCIAL_FRAME =
    'w-full overflow-hidden rounded-lg bg-slate-200 shadow-soft dark:bg-zinc-800';

export const SOCIAL_FIELDS = 'grid gap-3 p-4';

export const SOCIAL_SETTINGS = 'grid gap-2 px-4 pb-4';

export const SOCIAL_ARTWORK_FIELDS =
    '@min-[48rem]/workspace:grid-cols-[minmax(0,2fr)_minmax(0,2fr)_minmax(0,1fr)]';
export const SOCIAL_MEME_FIELDS = '@min-[36rem]/workspace:grid-cols-2';
export const SOCIAL_PREVIEW_META =
    'flex w-full max-w-[52rem] flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-left text-xs text-slate-600 dark:text-slate-400';

export function socialFrameSize(width: number, height: number) {
    return { aspectRatio: width / height, maxWidth: `min(52rem, ${(45 * width) / height}vh)` };
}
export const SOCIAL_WRITING_LAYOUT =
    'grid min-h-full gap-3 grid-rows-[minmax(15rem,34vh)_minmax(18rem,1fr)] @min-[54rem]/workspace:h-full @min-[54rem]/workspace:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] @min-[54rem]/workspace:grid-rows-[minmax(0,1fr)]';

export const SOCIAL_CAMPAIGN_FIELDS = 'grid gap-3 p-4 @min-[40rem]/workspace:grid-cols-3';

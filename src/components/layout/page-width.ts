/** Pages without the tools sidebar keep the landing page's content width (1160px at 1440px), centered. */
export const CAPPED_WIDTH = 'mx-auto w-full max-w-[1160px]';

export const isCappedPage = (path: string) => path === '/privacy' || path === '/terms';

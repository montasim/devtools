import { rankTools } from '@/lib/catalog';
import { currentLanguage } from '@/lib/language';
import { wantsMeaning } from '@/lib/meaning-search';

const SURE_WORDS = 12;

export const readsEnglish = (text: string) =>
    currentLanguage() === 'en' && !/(?!\p{Script=Latin})\p{L}/u.test(text);

export const meaningLeads = (text: string) =>
    wantsMeaning(text) && readsEnglish(text) && (rankTools(text, 1)[0]?.score ?? 0) < SURE_WORDS;

console.assert(
    meaningLeads('my photo is sideways') &&
        !meaningLeads('json') &&
        !meaningLeads('আমার ছবি ছোট করো'),
    'the model leads for English descriptions, not for one word or another script',
);

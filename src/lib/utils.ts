import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

/** Merge Tailwind classes, later ones win (shadcn convention). */
export function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs));
}

/** 1:05, or 1:02:05 past an hour. */
export const clock = (seconds: number) => {
    const s = Math.floor(seconds);
    const mmss = `${Math.floor(s / 60) % 60}:${String(s % 60).padStart(2, '0')}`;
    return s >= 3600 ? `${Math.floor(s / 3600)}:${mmss.padStart(5, '0')}` : mmss;
};

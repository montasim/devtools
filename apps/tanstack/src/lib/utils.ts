import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

/** Merge Tailwind classes, later ones win (shadcn convention). */
export function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs));
}

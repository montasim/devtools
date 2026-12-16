import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

const twMerge = extendTailwindMerge({
    extend: {
        theme: {
            text: ['2xs', 'label', 'md'],
            radius: ['xs'],
        },
    },
});

export function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs));
}

console.assert(
    cn('text-primary-text', 'text-label') === 'text-primary-text text-label',
    'custom text sizes must not replace text colours',
);

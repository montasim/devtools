import { parseColor } from '@/features/utilities/components/color-model';

export function cssColor(input: string, label = 'Color') {
    const result = parseColor(input);
    if (!result) throw new Error(label + ' must be a valid HEX, RGB, HSL, HSV or OKLCH color.');
    return result;
}

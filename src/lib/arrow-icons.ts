import {
    ArrowLeft01Icon as Left01,
    ArrowLeft02Icon as Left02,
    ArrowRight01Icon as Right01,
    ArrowRight02Icon as Right02,
    SidebarLeft01Icon as Sidebar01,
} from '@hugeicons/core-free-icons';
import type { IconSvgElement } from '@hugeicons/react';

const turning = (icon: IconSvgElement): IconSvgElement =>
    icon.map(([tag, shape]) => [tag, { ...shape, 'data-turns': '' }] as const);

export const ArrowLeft01Icon = turning(Left01);
export const ArrowLeft02Icon = turning(Left02);
export const ArrowRight01Icon = turning(Right01);
export const ArrowRight02Icon = turning(Right02);
export const SidebarLeft01Icon = turning(Sidebar01);

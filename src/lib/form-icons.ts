import {
    ArrowDown01Icon,
    Calendar03Icon,
    CallIcon,
    CheckListIcon,
    CheckmarkSquare02Icon,
    Clock01Icon,
    HeadingIcon,
    InputLongTextIcon,
    InputNumericIcon,
    InputShortTextIcon,
    Link01Icon,
    Mail01Icon,
    RadioButtonIcon,
} from '@hugeicons/core-free-icons';
import type { IconSvgElement } from '@hugeicons/react';

import type { FieldType } from '@/lib/form-fields';

export const TYPE_ICONS: Record<FieldType, IconSvgElement> = {
    text: InputShortTextIcon,
    'long-text': InputLongTextIcon,
    email: Mail01Icon,
    phone: CallIcon,
    website: Link01Icon,
    number: InputNumericIcon,
    date: Calendar03Icon,
    time: Clock01Icon,
    dropdown: ArrowDown01Icon,
    'single-choice': RadioButtonIcon,
    'multiple-choice': CheckListIcon,
    checkbox: CheckmarkSquare02Icon,
    section: HeadingIcon,
};

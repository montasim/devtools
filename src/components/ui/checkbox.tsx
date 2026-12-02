import type * as React from 'react';

import { cn } from '@/lib/utils';

type CheckboxProps = Omit<React.ComponentProps<'input'>, 'type' | 'checked' | 'onChange'> & {
    checked?: boolean;
    onCheckedChange?: (checked: boolean) => void;
    onChange?: React.ChangeEventHandler<HTMLInputElement>;
};

/**
 * Toggles (Wrap lines, Sort keys, Ignore case…): a native checkbox drawn by app.css so its outline matches
 * the Copy button (slate-200, white/15 in dark) and checked is brand green with a white tick.
 */
function Checkbox({ className, checked, onCheckedChange, onChange, ...props }: CheckboxProps) {
    return (
        <input
            type="checkbox"
            data-slot="checkbox"
            checked={checked}
            onChange={(e) => {
                onChange?.(e);
                onCheckedChange?.(e.target.checked);
            }}
            className={cn('size-3.5 shrink-0', className)}
            {...props}
        />
    );
}

export { Checkbox };

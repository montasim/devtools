import { Slider as SliderPrimitive } from 'radix-ui';
import type * as React from 'react';

import { cn } from '@/lib/utils';

function Slider({
    className,
    defaultValue,
    value,
    min = 0,
    max = 100,
    'aria-label': label,
    ...props
}: React.ComponentProps<typeof SliderPrimitive.Root>) {
    const values = value ?? defaultValue ?? [min];
    return (
        <SliderPrimitive.Root
            data-slot="slider"
            defaultValue={defaultValue}
            value={value}
            min={min}
            max={max}
            className={cn(
                'relative flex w-[90px] touch-none items-center select-none data-disabled:opacity-45',
                className,
            )}
            {...props}
        >
            <SliderPrimitive.Track
                data-slot="slider-track"
                className="relative h-1 grow overflow-hidden rounded-xs bg-border-strong"
            >
                <SliderPrimitive.Range
                    data-slot="slider-range"
                    className="absolute h-full bg-primary"
                />
            </SliderPrimitive.Track>
            {values.map((_, index) => (
                <SliderPrimitive.Thumb
                    data-slot="slider-thumb"
                    key={index}
                    aria-label={label}
                    className="tap-area block size-3.5 shrink-0 cursor-grab rounded-full border-2 border-primary bg-card outline-none focus-visible:ring-3 focus-visible:ring-primary-soft"
                />
            ))}
        </SliderPrimitive.Root>
    );
}

export { Slider };

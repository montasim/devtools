import { cva, type VariantProps } from 'class-variance-authority';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { Search01Icon } from '@hugeicons/core-free-icons';
import { useRef } from 'react';
import type * as React from 'react';

import { VoiceSearch } from '@/components/ui/voice-search';
import { cn } from '@/lib/utils';

const inputVariants = cva(
    'h-7 min-w-0 rounded-lg border border-border-strong bg-card px-2 text-sm text-foreground transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary-soft disabled:pointer-events-none disabled:opacity-45 aria-invalid:border-destructive file:border-0 file:bg-transparent file:text-sm file:font-medium',
    {
        variants: {
            tone: {
                default: '',
                missing: 'border-warning ring-3 ring-warning-soft',
                secret: 'bg-[color-mix(in_srgb,var(--primary-text)_6%,var(--card))] font-mono',
            },
            width: {
                full: 'w-full',
                fit: 'field-sizing-content',
                shortcut: 'w-24 text-center',
                wide: 'field-sizing-content min-w-[120px]',
            },
        },
        defaultVariants: { tone: 'default', width: 'full' },
    },
);

function Input({
    className,
    tone,
    width,
    type,
    icon,
    ...props
}: React.ComponentProps<'input'> & VariantProps<typeof inputVariants> & { icon?: IconSvgElement }) {
    const wrap = useRef<HTMLSpanElement | null>(null);
    const search = type === 'search' || icon === Search01Icon;
    if (icon) {
        return (
            <span
                ref={wrap}
                className={cn('relative inline-flex', width === 'full' || !width ? 'w-full' : '')}
            >
                <HugeiconsIcon
                    icon={icon}
                    className="pointer-events-none absolute top-1/2 left-[9px] size-[17px] -translate-y-1/2 text-muted-foreground"
                />
                <input
                    type={type}
                    data-slot="input"
                    className={cn(
                        inputVariants({ tone, width }),
                        'pl-8',
                        search && 'pr-8',
                        className,
                    )}
                    {...props}
                />
                {search ? (
                    <span className="absolute top-1/2 right-0.5 flex -translate-y-1/2 items-center rounded-md bg-card">
                        <VoiceSearch
                            value={String(props.value ?? '')}
                            onValueChange={(text) =>
                                typeInto(wrap.current?.querySelector('input') ?? null, text)
                            }
                            label={props['aria-label'] ?? 'Search'}
                        />
                    </span>
                ) : null}
            </span>
        );
    }
    return (
        <input
            type={type}
            data-slot="input"
            className={cn(inputVariants({ tone, width }), className)}
            {...props}
        />
    );
}

function typeInto(field: HTMLInputElement | null, text: string) {
    if (!field) return;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(field, text);
    field.dispatchEvent(new Event('input', { bubbles: true }));
}

export { Input, inputVariants };

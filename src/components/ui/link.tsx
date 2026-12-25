import { createLink } from '@tanstack/react-router';
import type { ComponentProps } from 'react';
import { said } from '@/lib/language';

function Anchor(props: ComponentProps<'a'>) {
    return (
        <a
            {...said(props)}
            className="rounded-sm text-sm text-primary-text underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-primary"
        />
    );
}

const TextLink = createLink(Anchor);

export { TextLink };

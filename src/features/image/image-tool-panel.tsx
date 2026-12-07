import type { ComponentProps, ReactNode } from 'react';

import { Panel } from '@/features/security/components/security-ui';

export type ImageInput = {
    actions: ReactNode;
    details: ReactNode;
    empty: ReactNode;
};

export function ImageToolPanel({
    input,
    actions,
    children,
    ...panel
}: ComponentProps<typeof Panel> & { input: ImageInput }) {
    return (
        <Panel
            {...panel}
            actions={
                <>
                    {input.actions}
                    {actions}
                </>
            }
        >
            {input.details}
            {children}
        </Panel>
    );
}

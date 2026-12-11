import type { ReactNode } from 'react';

import { InspectorSection, ModeLayout } from '@/components/workspace/mode';

export type ImageInput = {
    actions: ReactNode;
    /** The picture's name, size and any error; nothing before a picture is open. */
    details?: ReactNode;
    empty: ReactNode;
};

/**
 * The image tasks' workspace in the spec's editor mode: settings and actions in the options strip,
 * the result on the canvas, the picture's details in the inspector.
 */
export function ImageToolPanel({
    input,
    actions,
    settings,
    guide,
    children,
}: {
    input: ImageInput;
    actions?: ReactNode;
    settings?: ReactNode;
    guide?: string;
    children: ReactNode;
    /** Accepted for the old Panel props; the mode fills the page anyway. */
    title?: ReactNode;
    fill?: boolean;
    flush?: boolean;
}) {
    return (
        <ModeLayout
            options={
                <>
                    {settings}
                    <span className="ml-auto flex flex-wrap items-center gap-2">
                        {input.actions}
                        {actions}
                    </span>
                </>
            }
            inspector={
                input.details && (
                    <InspectorSection title="Details">{input.details}</InspectorSection>
                )
            }
        >
            <div
                data-guide={guide}
                className="flex min-h-0 flex-1 flex-col overflow-auto bg-canvas"
            >
                {children}
            </div>
        </ModeLayout>
    );
}

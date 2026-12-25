import { Collapsible as CollapsiblePrimitive } from 'radix-ui';
import { said } from '@/lib/language';

function Collapsible({ ...props }: React.ComponentProps<typeof CollapsiblePrimitive.Root>) {
    return <CollapsiblePrimitive.Root data-slot="collapsible" {...props} />;
}

function CollapsibleTrigger({
    ...props
}: React.ComponentProps<typeof CollapsiblePrimitive.CollapsibleTrigger>) {
    return (
        <CollapsiblePrimitive.CollapsibleTrigger data-slot="collapsible-trigger" {...said(props)} />
    );
}

function CollapsibleContent({
    ...props
}: React.ComponentProps<typeof CollapsiblePrimitive.CollapsibleContent>) {
    return (
        <CollapsiblePrimitive.CollapsibleContent data-slot="collapsible-content" {...said(props)} />
    );
}

export { Collapsible, CollapsibleTrigger, CollapsibleContent };

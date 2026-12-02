import { Link } from '@tanstack/react-router';
import type { ComponentProps } from 'react';
import { toast } from 'sonner';

import { type CatalogTool, notBuiltMessage } from './tools';

type ToolLinkProps = Omit<ComponentProps<'a'>, 'href'> & { tool: CatalogTool };

/**
 * A link to a tool. Built tools navigate to their page; the rest keep the prototype's `href="#"` and,
 * instead of a dead link, say they aren't available yet.
 */
export function ToolLink({ tool, onClick, ...props }: ToolLinkProps) {
    if (tool.route) return <Link {...tool.route} {...props} onClick={onClick} />;
    return (
        <a
            href="#"
            {...props}
            onClick={(e) => {
                onClick?.(e);
                e.preventDefault();
                toast.info(notBuiltMessage(tool.name));
            }}
        />
    );
}

import {
    Coffee02Icon,
    FavouriteIcon,
    GithubIcon,
    LegalDocument01Icon,
    Message01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useNavigate } from '@tanstack/react-router';

import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

const LINKS = [
    { label: 'Support DevTools', icon: Coffee02Icon, href: 'https://www.supportkori.com/montasim' },
    { label: 'Source on GitHub', icon: GithubIcon, href: 'https://github.com/montasim/devtools' },
    {
        label: 'Send feedback',
        icon: Message01Icon,
        href: 'https://montasim.dev/projects/devtools/contact',
    },
];

export function SupportMenu({ rail }: { rail: boolean }) {
    const navigate = useNavigate();
    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button
                    variant="ghost"
                    size={rail ? 'icon' : 'default'}
                    aria-label="Support"
                    data-beat=""
                >
                    <HugeiconsIcon icon={FavouriteIcon} />
                    {rail ? null : 'Support'}
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent fit side={rail ? 'right' : 'top'} align="start">
                {LINKS.map((link) => (
                    <DropdownMenuItem
                        key={link.label}
                        onSelect={() => window.open(link.href, '_blank', 'noopener,noreferrer')}
                    >
                        <HugeiconsIcon icon={link.icon} />
                        {link.label}
                    </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                    onSelect={() =>
                        void navigate({ to: '/legal', search: { document: 'privacy' } })
                    }
                >
                    <HugeiconsIcon icon={LegalDocument01Icon} />
                    Privacy and terms
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
